import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  Eye,
  EyeOff,
  Grid,
  Maximize2,
  Minimize2,
  MousePointer,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { formatQuestionNumber, getOptionLabels, QUESTION_TYPE_CATALOG } from '../data/questionBankDefaults';
import { SavedQuestionPaper } from '../types/erp';
import { playNoticeChime } from '../utils/soundAndNotify';

interface SmartboardModalProps {
  paper: SavedQuestionPaper;
  onClose: () => void;
}

type BoardTheme = 'chalkboard' | 'obsidian' | 'whiteboard';
type DrawTool = 'pointer' | 'pen' | 'highlighter' | 'eraser';

export const SmartboardModal: React.FC<SmartboardModalProps> = ({ paper, onClose }) => {
  const { tr } = useErp();
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [boardTheme, setBoardTheme] = useState<BoardTheme>('chalkboard');
  const [viewMode, setViewMode] = useState<'slide' | 'overview'>('slide');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealAnswer, setRevealAnswer] = useState(false);
  const [selectedTapOption, setSelectedTapOption] = useState<Record<string, number>>({});
  const [fontScale, setFontScale] = useState(1.15);

  // Timer state
  const [timerSeconds, setTimerSeconds] = useState((paper.onlineTimeMinutes || 30) * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Annotation canvas state
  const [drawTool, setDrawTool] = useState<DrawTool>('pointer');
  const [penColor, setPenColor] = useState('#fde047');
  const isDrawingRef = useRef(false);

  const items = paper.items;
  const activeItem = items[currentIndex] || items[0];

  // Auto countdown timer
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playNoticeChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && viewMode === 'slide') {
        setCurrentIndex((i) => Math.min(items.length - 1, i + 1));
        setRevealAnswer(false);
      } else if (e.key === 'ArrowLeft' && viewMode === 'slide') {
        setCurrentIndex((i) => Math.max(0, i - 1));
        setRevealAnswer(false);
      } else if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [items.length, viewMode]);

  // Sync canvas dimensions with stage
  useEffect(() => {
    const syncSize = () => {
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (!canvas || !stage) return;
      canvas.width = stage.clientWidth;
      canvas.height = stage.clientHeight;
    };
    syncSize();
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, [viewMode, boardTheme, isFullscreen]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && rootRef.current) {
        await rootRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Browser blocked programmatic fullscreen; fallback overlay already fills viewport
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const getPointerXY = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drawTool === 'pointer') return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getPointerXY(e);

    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (drawTool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = 26;
      ctx.globalAlpha = 1;
    } else if (drawTool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = penColor;
      ctx.lineWidth = 18;
      ctx.globalAlpha = 0.35;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = penColor;
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = 1;
    }
  };

  const onCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || drawTool === 'pointer') return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getPointerXY(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const onCanvasPointerUp = () => {
    isDrawingRef.current = false;
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.closePath();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  };

  const themeClasses: Record<BoardTheme, string> = {
    chalkboard: 'bg-[#0b3b2e] text-slate-50',
    obsidian: 'bg-slate-950 text-slate-100',
    whiteboard: 'bg-slate-50 text-slate-900',
  };

  const mins = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
  const secs = String(timerSeconds % 60).padStart(2, '0');
  const optLabels = getOptionLabels(paper.controlConfig.paperLanguage, 5);

  return (
    <div
      ref={rootRef}
      className={`fixed inset-0 z-[60] flex flex-col select-none ${themeClasses[boardTheme]}`}
    >
      {/* Smartboard Top Toolbar */}
      <header className="px-4 py-2.5 border-b border-white/15 bg-black/25 backdrop-blur-md flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <h2 className="font-bold text-sm sm:text-base truncate">
              {paper.examNameBn} · {paper.subjectNameBn} ({paper.classNameBn})
            </h2>
            <p className="text-[11px] opacity-75">
              {tr('ডিজিটাল শ্রেণিকক্ষ স্মার্টবোর্ড', 'Interactive Classroom Smartboard')}
            </p>
          </div>
        </div>

        {/* Drawing & Presentation Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Tool Selector */}
          <div className="flex items-center bg-black/30 rounded-xl p-1 gap-0.5">
            {[
              { id: 'pointer', icon: MousePointer, title: tr('পয়েন্টার', 'Pointer') },
              { id: 'pen', icon: PenTool, title: tr('কলম', 'Pen') },
              { id: 'highlighter', icon: PenTool, title: tr('হাইলাইটার', 'Highlighter') },
              { id: 'eraser', icon: Eraser, title: tr('ইরেজার', 'Eraser') },
            ].map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setDrawTool(tool.id as DrawTool)}
                  title={tool.title}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                    drawTool === tool.id
                      ? 'bg-teal-600 text-white'
                      : 'text-white/80 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">{tool.title}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={clearCanvas}
              title={tr('আঁকা মুছুন', 'Clear Board Ink')}
              className="px-2 py-1.5 rounded-lg text-xs text-rose-300 hover:bg-white/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Ink Colors */}
          <div className="flex items-center gap-1 px-1.5">
            {['#fde047', '#38bdf8', '#fb7185', '#4ade80', '#ffffff', '#0f172a'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setPenColor(c);
                  if (drawTool === 'pointer' || drawTool === 'eraser') setDrawTool('pen');
                }}
                className={`w-5 h-5 rounded-full border-2 ${
                  penColor === c ? 'border-white scale-110' : 'border-white/30'
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Color ${c}`}
              />
            ))}
          </div>

          {/* Timer */}
          <div className="flex items-center gap-1.5 bg-black/30 rounded-xl px-2.5 py-1 text-xs font-mono tabular-nums text-white">
            <Clock className="w-3.5 h-3.5 text-amber-300" />
            <span>{mins}:{secs}</span>
            <button
              type="button"
              onClick={() => setTimerRunning((v) => !v)}
              className="p-1 hover:bg-white/15 rounded"
            >
              {timerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerSeconds((paper.onlineTimeMinutes || 30) * 60);
              }}
              className="p-1 hover:bg-white/15 rounded"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>

          {/* Zoom & Theme & View Mode */}
          <button
            type="button"
            onClick={() => setFontScale((s) => Math.max(0.85, Number((s - 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg bg-black/30 text-white hover:bg-black/50"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setFontScale((s) => Math.min(1.8, Number((s + 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg bg-black/30 text-white hover:bg-black/50"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <select
            value={boardTheme}
            onChange={(e) => setBoardTheme(e.target.value as BoardTheme)}
            className="px-2 py-1.5 rounded-lg bg-black/40 text-white text-xs border border-white/20"
          >
            <option value="chalkboard">{tr('গ্রিন বোর্ড', 'Chalkboard')}</option>
            <option value="obsidian">{tr('ডার্ক বোর্ড', 'Dark Board')}</option>
            <option value="whiteboard">{tr('হোয়াইট বোর্ড', 'Whiteboard')}</option>
          </select>

          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'slide' ? 'overview' : 'slide'))}
            className="px-2.5 py-1.5 rounded-lg bg-black/30 text-white text-xs font-semibold flex items-center gap-1"
          >
            <Grid className="w-3.5 h-3.5" />
            {viewMode === 'slide' ? tr('সব প্রশ্ন', 'All') : tr('স্লাইড ভিউ', 'Slide')}
          </button>

          <button
            type="button"
            onClick={() => setRevealAnswer((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              revealAnswer ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-slate-950'
            }`}
          >
            {revealAnswer ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {revealAnswer ? tr('উত্তর লুকান', 'Hide Answer') : tr('উত্তর দেখুন', 'Show Answer')}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg bg-black/30 text-white hover:bg-black/50"
            title="Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
              onClose();
            }}
            className="p-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700"
            title="Exit Smartboard"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Stage Area + Transparent Drawing Canvas Overlay */}
      <div ref={stageRef} className="relative flex-1 overflow-y-auto p-6 sm:p-10">
        {viewMode === 'slide' && activeItem ? (
          <div className="max-w-4xl mx-auto space-y-6 pb-20" style={{ fontSize: `${Math.round(fontScale * 18)}px` }}>
            <div className="flex items-center justify-between text-xs uppercase tracking-wider opacity-75">
              <span>
                {QUESTION_TYPE_CATALOG.find((m) => m.id === activeItem.type)?.labelBn} ·{' '}
                {tr('প্রশ্ন', 'Question')} {formatQuestionNumber(currentIndex + 1, paper.controlConfig.numberingStyle)} /{' '}
                {formatQuestionNumber(items.length, paper.controlConfig.numberingStyle)}
              </span>
              <span className="font-bold tabular-nums">
                {tr('নম্বর:', 'Marks:')} {formatQuestionNumber(activeItem.marks, paper.controlConfig.numberingStyle)}
              </span>
            </div>

            {activeItem.stimulus && (
              <div className="p-4 rounded-2xl border border-current/20 bg-black/10 italic leading-relaxed">
                {activeItem.stimulus}
              </div>
            )}

            <div className="font-semibold leading-relaxed whitespace-pre-wrap">
              <span className="font-extrabold mr-2">
                {formatQuestionNumber(currentIndex + 1, paper.controlConfig.numberingStyle)}.
              </span>
              {activeItem.prompt}
            </div>

            {Array.isArray(activeItem.options) && activeItem.options.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {activeItem.options.map((opt, oIdx) => {
                  const chosen = selectedTapOption[activeItem.id];
                  const isCorrect = activeItem.correctOptionIndex === oIdx;
                  const showCorrect = (revealAnswer || chosen !== undefined) && isCorrect;
                  const showWrong = chosen === oIdx && !isCorrect;
                  return (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() => {
                        setSelectedTapOption((prev) => ({ ...prev, [activeItem.id]: oIdx }));
                        if (isCorrect) playNoticeChime();
                      }}
                      className={`p-4 rounded-2xl border-2 text-left transition-all flex items-center gap-3 ${
                        showCorrect
                          ? 'border-emerald-400 bg-emerald-500/25 font-bold'
                          : showWrong
                          ? 'border-rose-400 bg-rose-500/25'
                          : 'border-current/25 hover:border-current/60 bg-black/10'
                      }`}
                    >
                      <span className="w-8 h-8 rounded-full border border-current/40 flex items-center justify-center font-bold shrink-0">
                        {optLabels[oIdx] || oIdx + 1}
                      </span>
                      <span className="flex-1">{opt}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {revealAnswer && activeItem.answerText && (
              <div className="p-5 rounded-2xl border-2 border-emerald-400 bg-emerald-500/20 space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  {tr('সঠিক উত্তর / সমাধান', 'Verified Answer / Solution')}
                </p>
                <p className="font-medium leading-relaxed whitespace-pre-wrap">
                  {activeItem.answerText}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="max-w-5xl mx-auto space-y-5 pb-20" style={{ fontSize: `${Math.round(fontScale * 15)}px` }}>
            {items.map((it, idx) => (
              <div
                key={it.id}
                onClick={() => {
                  setCurrentIndex(idx);
                  setViewMode('slide');
                }}
                className="p-4 rounded-2xl border border-current/20 bg-black/10 hover:bg-black/20 cursor-pointer space-y-2"
              >
                <div className="flex justify-between gap-2 font-semibold">
                  <span>
                    {formatQuestionNumber(idx + 1, paper.controlConfig.numberingStyle)}. {it.prompt}
                  </span>
                  <span className="text-xs opacity-75 shrink-0 tabular-nums">({it.marks})</span>
                </div>
                {revealAnswer && it.answerText && (
                  <p className="text-sm text-emerald-300 font-medium">
                    {tr('উত্তর:', 'Ans:')} {it.answerText}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Freehand Annotation Canvas */}
        <canvas
          ref={canvasRef}
          onPointerDown={onCanvasPointerDown}
          onPointerMove={onCanvasPointerMove}
          onPointerUp={onCanvasPointerUp}
          onPointerCancel={onCanvasPointerUp}
          className={`absolute inset-0 w-full h-full touch-none ${
            drawTool === 'pointer' ? 'pointer-events-none' : 'cursor-crosshair'
          }`}
        />
      </div>

      {/* Bottom Slide Navigation Bar */}
      {viewMode === 'slide' && (
        <footer className="px-4 py-3 border-t border-white/15 bg-black/30 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            disabled={currentIndex <= 0}
            onClick={() => {
              setCurrentIndex((i) => Math.max(0, i - 1));
              setRevealAnswer(false);
            }}
            className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <ChevronLeft className="w-4 h-4" />
            {tr('পূর্ববর্তী', 'Previous')}
          </button>

          <div className="flex items-center gap-1 overflow-x-auto max-w-xl px-2">
            {items.map((it, idx) => (
              <button
                key={it.id}
                type="button"
                onClick={() => {
                  setCurrentIndex(idx);
                  setRevealAnswer(false);
                }}
                className={`w-7 h-7 rounded-lg text-xs font-bold shrink-0 tabular-nums ${
                  idx === currentIndex
                    ? 'bg-teal-500 text-white'
                    : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={currentIndex >= items.length - 1}
            onClick={() => {
              setCurrentIndex((i) => Math.min(items.length - 1, i + 1));
              setRevealAnswer(false);
            }}
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5"
          >
            {tr('পরবর্তী', 'Next')}
            <ChevronRight className="w-4 h-4" />
          </button>
        </footer>
      )}
    </div>
  );
};
