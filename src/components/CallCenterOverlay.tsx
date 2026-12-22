import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  Sparkles,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { CallRecord } from '../types/erp';
import { formatNumberByLang, transliterateBnToEn } from '../utils/imageAndExport';
import {
  speakFallbackText,
  startIncomingCallRingtone,
  startOutgoingRingback,
  stopCallTones,
  unlockAudioNow,
} from '../utils/soundAndNotify';
import { MadrasaLogoMark } from './SplashScreen';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
    { urls: 'stun:stun.services.mozilla.com' },
  ],
};

export const CallCenterOverlay: React.FC = () => {
  const {
    user,
    portalMode,
    adminVerified,
    institution,
    guardianLinks,
    activeCall,
    pendingOutgoingCallDraft,
    setActiveCall,
    clearOutgoingCallDraft,
    createCallDoc,
    updateCallDoc,
    appendCallIce,
    tr,
    lang,
    notify,
  } = useErp();

  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [connectingOut, setConnectingOut] = useState(false);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const [voiceLoading, setVoiceLoading] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const stopFallbackSpeechRef = useRef<(() => void) | null>(null);

  const appliedAnswerRef = useRef(false);
  const appliedRemoteIceRef = useRef<Set<string>>(new Set());
  const activeCallIdRef = useRef<string | null>(null);

  const cleanupMediaAndPc = () => {
    stopCallTones();
    if (stopFallbackSpeechRef.current) {
      stopFallbackSpeechRef.current();
      stopFallbackSpeechRef.current = null;
    }
    if (voiceAudioRef.current) {
      voiceAudioRef.current.pause();
      voiceAudioRef.current.src = '';
    }
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((tr) => tr.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    appliedAnswerRef.current = false;
    appliedRemoteIceRef.current = new Set();
    setMuted(false);
    setCameraOff(false);
    setElapsedSec(0);
    setVoicePlaying(false);
    setVoiceLoading(false);
  };

  // Start outgoing WebRTC call cleanly when pendingOutgoingCallDraft is set
  useEffect(() => {
    if (!pendingOutgoingCallDraft || !user) return;
    let cancelled = false;

    const launchOutgoing = async () => {
      setConnectingOut(true);
      unlockAudioNow();
      const { callKind, student } = pendingOutgoingCallDraft;
      const isVideo = callKind === 'webrtc_video';

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: isVideo ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false,
          });
        } catch (videoErr) {
          if (isVideo) {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: true,
              video: false,
            });
            notify(
              'info',
              tr('ক্যামেরা অনুমতি না থাকায় অডিও কলে সুইচ করা হয়েছে।', 'Camera permission not available; switched to audio call.')
            );
          } else {
            throw videoErr;
          }
        }
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        cleanupMediaAndPc();
        localStreamRef.current = stream;
        if (localVideoRef.current && isVideo) {
          localVideoRef.current.srcObject = stream;
        }

        const pc = new RTCPeerConnection(RTC_CONFIG);
        pcRef.current = pc;

        const remoteStream = new MediaStream();
        remoteStreamRef.current = remoteStream;
        pc.ontrack = (evt) => {
          evt.streams[0]?.getTracks().forEach((tr) => {
            remoteStream.addTrack(tr);
          });
          if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = remoteStream;
          }
          if (remoteAudioRef.current) {
            remoteAudioRef.current.srcObject = remoteStream;
            remoteAudioRef.current.play().catch(() => {});
          }
        };

        stream.getTracks().forEach((track) => pc.addTrack(track, stream));

        const callId = `rtc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        activeCallIdRef.current = callId;
        const bufferedIce: string[] = [];
        let docCreated = false;

        pc.onicecandidate = (evt) => {
          if (evt.candidate) {
            const iceJson = JSON.stringify(evt.candidate.toJSON());
            if (!docCreated) {
              if (bufferedIce.length < 20) bufferedIce.push(iceJson);
            } else {
              appendCallIce(callId, 'callerIce', iceJson);
            }
          }
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        const isAdminCaller = adminVerified && portalMode === 'admin';
        const linkUids = guardianLinks
          .filter((l) => l.status === 'active' && l.studentDocId === student.id)
          .map((l) => l.guardianUid);
        const authGuardianUids = Array.from(
          new Set([
            ...(student.authorizedGuardianUids || []),
            ...linkUids,
            ...(!isAdminCaller ? [user.uid] : []),
          ].filter(Boolean))
        ).slice(0, 10);

        const now = new Date().toISOString();
        const myLink = guardianLinks.find(
          (l) => l.status === 'active' && l.guardianUid === user.uid && l.studentDocId === student.id
        );
        const callerName = isAdminCaller
          ? tr(institution.nameBn, institution.nameEn || institution.nameBn)
          : myLink?.guardianName || user.displayName || student.fatherNameBn || 'Guardian';

        const callRecord: CallRecord = {
          id: callId,
          callKind,
          callerRole: isAdminCaller ? 'admin' : 'guardian',
          callerUid: user.uid,
          callerName: callerName.slice(0, 140),
          calleeRole: isAdminCaller ? 'guardian' : 'admin',
          studentDocId: student.id,
          studentId: student.studentId,
          studentNameBn: student.nameBn,
          studentNameEn: student.nameEn || transliterateBnToEn(student.nameBn),
          authorizedGuardianUids: authGuardianUids,
          status: 'ringing',
          offerSdp: JSON.stringify(offer).slice(0, 24000),
          callerIce: bufferedIce,
          calleeIce: [],
          createdAt: now,
          updatedAt: now,
        };

        await createCallDoc(callRecord);
        docCreated = true;
        clearOutgoingCallDraft();
        setActiveCall(callRecord);
        startOutgoingRingback();
      } catch (err) {
        cleanupMediaAndPc();
        clearOutgoingCallDraft();
        notify(
          'error',
          `${tr('কল শুরু করা যায়নি: মাইক্রোফোন/ক্যামেরা অনুমতি দিন।', 'Unable to start call: allow microphone/camera permissions.')}${err instanceof Error && err.message ? ` (${err.message})` : ''}`
        );
      } finally {
        setConnectingOut(false);
      }
    };

    launchOutgoing();
    return () => {
      cancelled = true;
    };
  }, [pendingOutgoingCallDraft]);

  // Manage audio/video element attachment whenever stream/call changes
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
    if (remoteAudioRef.current && remoteStreamRef.current) {
      remoteAudioRef.current.srcObject = remoteStreamRef.current;
      remoteAudioRef.current.play().catch(() => {});
    }
  });

  // Ringing & WebRTC Signaling Synchronization Effect
  useEffect(() => {
    if (!activeCall || !user) return;
    const isIncomingForMe = activeCall.callerUid !== user.uid;

    // Reset state if different call
    if (activeCallIdRef.current !== activeCall.id) {
      activeCallIdRef.current = activeCall.id;
      appliedAnswerRef.current = false;
      appliedRemoteIceRef.current = new Set();
    }

    if (activeCall.status === 'ringing') {
      if (isIncomingForMe) {
        startIncomingCallRingtone();
      } else {
        startOutgoingRingback();
      }
    } else if (activeCall.status === 'accepted') {
      stopCallTones();
    } else if (
      activeCall.status === 'rejected' ||
      activeCall.status === 'ended' ||
      activeCall.status === 'missed'
    ) {
      cleanupMediaAndPc();
      const timer = setTimeout(() => {
        setActiveCall(null);
      }, 1100);
      return () => clearTimeout(timer);
    }

    // Caller applies answerSdp + calleeIce once remote answers
    const pc = pcRef.current;
    if (pc && !isIncomingForMe && activeCall.answerSdp && !appliedAnswerRef.current) {
      appliedAnswerRef.current = true;
      try {
        const ans = JSON.parse(activeCall.answerSdp) as RTCSessionDescriptionInit;
        pc.setRemoteDescription(new RTCSessionDescription(ans)).catch(() => {});
      } catch {
        // ignore invalid SDP JSON
      }
    }

    if (pc) {
      const remoteIceList = isIncomingForMe
        ? activeCall.callerIce || []
        : activeCall.calleeIce || [];
      remoteIceList.forEach((iceJson) => {
        if (!appliedRemoteIceRef.current.has(iceJson)) {
          appliedRemoteIceRef.current.add(iceJson);
          try {
            const candidate = JSON.parse(iceJson) as RTCIceCandidateInit;
            pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
          } catch {
            // ignore bad candidate
          }
        }
      });
    }
  }, [activeCall, user]);

  // Call duration timer
  useEffect(() => {
    if (!activeCall || activeCall.status !== 'accepted') {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeCall?.id, activeCall?.status]);

  const playAutoVoiceScript = async (call: CallRecord) => {
    const scriptText =
      lang === 'bn'
        ? call.voiceScriptBn || call.voiceScriptEn || ''
        : call.voiceScriptEn || call.voiceScriptBn || '';
    if (!scriptText) return;

    if (stopFallbackSpeechRef.current) {
      stopFallbackSpeechRef.current();
      stopFallbackSpeechRef.current = null;
    }

    setVoiceLoading(true);
    setVoicePlaying(true);

    try {
      const res = await fetch('/api/tts/voice-call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: scriptText, lang }),
      });
      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        fallbackTts?: boolean;
      };

      if (data.audioBase64 && voiceAudioRef.current) {
        const audioUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
        voiceAudioRef.current.src = audioUrl;
        voiceAudioRef.current.onended = () => {
          setVoicePlaying(false);
        };
        setVoiceLoading(false);
        await voiceAudioRef.current.play();
        return;
      }
    } catch {
      // Fallback seamlessly to browser SpeechSynthesis
    }

    setVoiceLoading(false);
    stopFallbackSpeechRef.current = speakFallbackText(scriptText, lang, () => {
      setVoicePlaying(false);
    });
  };

  const handleAcceptCall = async () => {
    if (!activeCall || !user) return;
    unlockAudioNow();
    stopCallTones();

    if (activeCall.callKind === 'auto_voice') {
      await updateCallDoc(activeCall.id, { status: 'accepted' });
      playAutoVoiceScript(activeCall);
      return;
    }

    // Two-way WebRTC Call Accept
    const isVideo = activeCall.callKind === 'webrtc_video';
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: isVideo ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false,
        });
      } catch (videoErr) {
        if (isVideo) {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: false,
          });
          notify(
            'info',
            tr('ক্যামেরা অনুমতি না থাকায় অডিও কলে রিসিভ করা হয়েছে।', 'Camera permission not available; answered as audio call.')
          );
        } else {
          throw videoErr;
        }
      }
      cleanupMediaAndPc();
      localStreamRef.current = stream;
      if (localVideoRef.current && isVideo) {
        localVideoRef.current.srcObject = stream;
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      const remoteStream = new MediaStream();
      remoteStreamRef.current = remoteStream;
      pc.ontrack = (evt) => {
        evt.streams[0]?.getTracks().forEach((tr) => remoteStream.addTrack(tr));
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = remoteStream;
          remoteAudioRef.current.play().catch(() => {});
        }
      };

      stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));

      const bufferedCalleeIce: string[] = [];
      let answerSaved = false;

      pc.onicecandidate = (evt) => {
        if (evt.candidate) {
          const iceJson = JSON.stringify(evt.candidate.toJSON());
          if (!answerSaved) {
            if (bufferedCalleeIce.length < 20) bufferedCalleeIce.push(iceJson);
          } else {
            appendCallIce(activeCall.id, 'calleeIce', iceJson);
          }
        }
      };

      if (activeCall.offerSdp) {
        const offer = JSON.parse(activeCall.offerSdp) as RTCSessionDescriptionInit;
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
      }

      (activeCall.callerIce || []).forEach((iceJson) => {
        if (!appliedRemoteIceRef.current.has(iceJson)) {
          appliedRemoteIceRef.current.add(iceJson);
          try {
            pc.addIceCandidate(new RTCIceCandidate(JSON.parse(iceJson))).catch(() => {});
          } catch {
            // ignore
          }
        }
      });

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      await updateCallDoc(activeCall.id, {
        status: 'accepted',
        answerSdp: JSON.stringify(answer).slice(0, 24000),
        ...(bufferedCalleeIce.length > 0 ? { calleeIce: bufferedCalleeIce } : {}),
      });
      answerSaved = true;
    } catch {
      notify(
        'error',
        tr('কল রিসিভ করতে মাইক্রোফোন/ক্যামেরার অনুমতি দিন।', 'Please allow microphone/camera permissions to answer this call.')
      );
      await updateCallDoc(activeCall.id, { status: 'rejected' });
      cleanupMediaAndPc();
      setActiveCall(null);
    }
  };

  const handleDeclineOrEndCall = async () => {
    const targetCall = activeCall;
    cleanupMediaAndPc();
    setActiveCall(null);
    if (!targetCall || !user) return;
    const isIncoming = targetCall.callerUid !== user.uid;
    const nextStatus =
      targetCall.status === 'ringing' && isIncoming ? 'rejected' : 'ended';
    await updateCallDoc(targetCall.id, { status: nextStatus }).catch(() => {});
  };

  const toggleMute = () => {
    const next = !muted;
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setMuted(next);
  };

  const toggleCamera = () => {
    const next = !cameraOff;
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    setCameraOff(next);
  };

  const timerText = useMemo(() => {
    const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
    const secs = String(elapsedSec % 60).padStart(2, '0');
    return formatNumberByLang(`${mins}:${secs}`, lang);
  }, [elapsedSec, lang]);

  if (connectingOut) {
    return (
      <div className="no-print fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 text-white">
        <div className="bg-slate-900 border border-slate-700 rounded-3xl p-8 max-w-sm w-full text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-teal-600/30 border border-teal-400 mx-auto flex items-center justify-center animate-pulse">
            <PhoneCall className="w-7 h-7 text-teal-300" />
          </div>
          <p className="font-bold text-base">
            {tr('মাইক্রোফোন ও কল সংযোগ হচ্ছে...', 'Connecting Audio / Video Call...')}
          </p>
        </div>
      </div>
    );
  }

  if (!activeCall || !user) return null;

  const isIncoming = activeCall.callerUid !== user.uid;
  const isVideo = activeCall.callKind === 'webrtc_video';
  const isAutoVoice = activeCall.callKind === 'auto_voice';

  const counterpartTitle = isIncoming
    ? activeCall.callerRole === 'admin'
      ? tr(institution.nameBn, institution.nameEn || institution.nameBn)
      : activeCall.callerName
    : activeCall.calleeRole === 'admin'
    ? tr(institution.nameBn, institution.nameEn || institution.nameBn)
    : `${lang === 'bn' ? activeCall.studentNameBn : activeCall.studentNameEn || activeCall.studentNameBn} — ${tr('অভিভাবক', 'Guardian')}`;

  const callTypeBadge = isAutoVoice
    ? tr('স্বয়ংক্রিয় ভয়েস কল (আসসালামু আলাইকুম)', 'Automated Welcome Voice Call')
    : isVideo
    ? tr('লাইভ ভিডিও কল', 'Live Video Call')
    : tr('লাইভ অডিও কল', 'Live Audio Call');

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-lg flex items-center justify-center p-4 text-white">
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />
      <audio ref={voiceAudioRef} className="hidden" />

      <div className="relative w-full max-w-md bg-gradient-to-b from-slate-900 via-teal-950/70 to-slate-950 border border-white/15 rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        {/* Top Call Header */}
        <div className="px-6 pt-6 pb-4 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-500/20 border border-teal-400/30 text-[11px] font-semibold text-teal-200">
              {isVideo ? (
                <Video className="w-3.5 h-3.5" />
              ) : isAutoVoice ? (
                <Sparkles className="w-3.5 h-3.5" />
              ) : (
                <Phone className="w-3.5 h-3.5" />
              )}
              {callTypeBadge}
            </span>
          </div>
          {activeCall.status === 'accepted' && (
            <span className="text-xs font-mono text-emerald-300 font-bold tabular-nums">
              {timerText}
            </span>
          )}
        </div>

        {/* Main Video / Voice Stage */}
        {isVideo && activeCall.status === 'accepted' ? (
          <div className="relative h-80 sm:h-96 bg-black flex items-center justify-center">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="absolute bottom-3 right-3 w-24 h-32 rounded-2xl object-cover border-2 border-white/40 shadow-lg bg-slate-800"
            />
            <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/55 text-xs font-semibold">
              {counterpartTitle}
            </div>
          </div>
        ) : (
          <div className="px-6 py-8 flex flex-col items-center text-center space-y-4">
            <div className="relative">
              {activeCall.status === 'ringing' && (
                <span className="absolute -inset-3 rounded-full bg-emerald-400/25 animate-ping" />
              )}
              <div className="relative p-1 rounded-full bg-gradient-to-tr from-teal-400 to-emerald-500">
                <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={84} />
              </div>
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold tracking-tight">{counterpartTitle}</h2>
              <p className="text-xs text-teal-200/90">
                {`${tr('শিক্ষার্থী:', 'Student:')} ${lang === 'bn' ? activeCall.studentNameBn : activeCall.studentNameEn || activeCall.studentNameBn} (${formatNumberByLang(activeCall.studentId, lang)})`}
              </p>
              <p className="text-xs font-semibold text-amber-300 pt-1">
                {activeCall.status === 'ringing'
                  ? isIncoming
                    ? tr('ইনকামিং কল আসছে — রিসিভ করুন...', 'Incoming Call — Ringing...')
                    : tr('রিং হচ্ছে, অপেক্ষা করুন...', 'Calling, ringing...')
                  : activeCall.status === 'accepted'
                  ? isAutoVoice
                    ? voiceLoading
                      ? tr('ভয়েস বার্তা প্রস্তুত হচ্ছে...', 'Preparing Voice Greeting...')
                      : voicePlaying
                      ? tr('ভয়েস বার্তা বাজছে 🔊', 'Speaking Voice Message 🔊')
                      : tr('ভয়েস বার্তা সম্পন্ন হয়েছে ✓', 'Voice Message Completed ✓')
                    : `${tr('সংযুক্ত', 'Connected')} · ${timerText}`
                  : activeCall.status === 'rejected'
                  ? tr('কল প্রত্যাখ্যান করা হয়েছে', 'Call Declined')
                  : tr('কল সমাপ্ত হয়েছে', 'Call Ended')}
              </p>
            </div>

            {isAutoVoice && activeCall.status === 'accepted' && (
              <div className="w-full p-4 rounded-2xl bg-white/10 border border-white/15 text-left space-y-2 max-h-48 overflow-y-auto">
                <div className="flex items-center justify-between text-xs text-emerald-300 font-bold">
                  <span className="flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4" />
                    {tr('মাদরাসার স্বাগতম ও তথ্য বার্তা', 'Official Voice Greeting')}
                  </span>
                  <button
                    type="button"
                    onClick={() => playAutoVoiceScript(activeCall)}
                    className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center gap-1 text-[11px]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {tr('পুনরায় শুনুন', 'Replay')}
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-slate-100">
                  {tr(activeCall.voiceScriptBn || activeCall.voiceScriptEn || '', activeCall.voiceScriptEn || activeCall.voiceScriptBn || '')}
                </p>
              </div>
            )}

            {isVideo && activeCall.status === 'ringing' && localStreamRef.current && (
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-28 h-36 rounded-2xl object-cover border border-white/25"
              />
            )}
          </div>
        )}

        {/* Call Controls Footer */}
        <div className="px-6 py-5 bg-black/30 border-t border-white/10 flex items-center justify-center gap-5">
          {activeCall.status === 'ringing' && isIncoming ? (
            <>
              <button
                type="button"
                onClick={handleDeclineOrEndCall}
                className="flex flex-col items-center gap-1.5"
              >
                <span className="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-700 flex items-center justify-center shadow-lg transition-transform active:scale-95">
                  <PhoneOff className="w-6 h-6" />
                </span>
                <span className="text-[11px] text-rose-200 font-semibold">
                  {tr('কেটে দিন', 'Decline')}
                </span>
              </button>

              <button
                type="button"
                onClick={handleAcceptCall}
                className="flex flex-col items-center gap-1.5"
              >
                <span className="w-16 h-16 rounded-full bg-emerald-600 hover:bg-emerald-500 flex items-center justify-center shadow-lg animate-bounce transition-transform active:scale-95">
                  {isVideo ? <Video className="w-7 h-7" /> : <Phone className="w-7 h-7" />}
                </span>
                <span className="text-xs text-emerald-200 font-bold">
                  {tr('রিসিভ করুন', 'Accept')}
                </span>
              </button>
            </>
          ) : (
            <>
              {!isAutoVoice && activeCall.status === 'accepted' && (
                <button
                  type="button"
                  onClick={toggleMute}
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                    muted ? 'bg-amber-500 text-slate-950' : 'bg-white/15 hover:bg-white/25'
                  }`}
                  title={tr('মাইক্রোফোন মিউট', 'Mute / Unmute')}
                >
                  {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
              )}

              {isVideo && activeCall.status === 'accepted' && (
                <button
                  type="button"
                  onClick={toggleCamera}
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                    cameraOff ? 'bg-amber-500 text-slate-950' : 'bg-white/15 hover:bg-white/25'
                  }`}
                  title={tr('ক্যামেরা বন্ধ/চালু', 'Toggle Camera')}
                >
                  {cameraOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                </button>
              )}

              <button
                type="button"
                onClick={handleDeclineOrEndCall}
                className="flex items-center gap-2 px-6 py-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-lg"
              >
                <PhoneOff className="w-5 h-5" />
                {tr('কল সমাপ্ত করুন', 'End Call')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
