import React, { useState, useEffect, useRef } from 'react';
import { Article, Segment, QuizQuestion, Vocabulary, GrammarPoint, WordDefinition } from '../types';
import { ChevronLeft, Volume2, HelpCircle, BookOpen, CheckCircle, XCircle, ArrowRight, Play, Pause, GraduationCap, X, AlertTriangle } from 'lucide-react';
import { lookupWord } from '../services/geminiService';

interface ArticleDetailProps {
  article: Article;
  onBack: () => void;
}

const ArticleDetail: React.FC<ArticleDetailProps> = ({ article, onBack }) => {
  const [activeTab, setActiveTab] = useState<'READ' | 'QUIZ'>('READ');
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number>(-1);
  
  if (!article.content) return null; 

  return (
    <div className="min-h-screen bg-white">
      {/* Sticky Header */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-gray-100 px-4 h-16 flex items-center justify-between">
        <button 
          onClick={onBack}
          className="p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-gray-100 rounded-full transition-colors"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        
        <div className="flex bg-gray-100 p-1 rounded-lg">
          <button 
            onClick={() => setActiveTab('READ')}
            className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-all ${activeTab === 'READ' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Read
          </button>
          <button 
            onClick={() => setActiveTab('QUIZ')}
            className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-all ${activeTab === 'QUIZ' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Quiz
          </button>
        </div>
        
        <div className="w-10"></div> 
      </div>

      <div className="max-w-3xl mx-auto px-4 py-6 pb-40">
        {activeTab === 'READ' ? (
          <ReadingView article={article} activeSegmentIndex={activeSegmentIndex} />
        ) : (
          <QuizView quiz={article.content.quiz} />
        )}
      </div>

      {/* Audio Player at Bottom if Audio Exists */}
      {activeTab === 'READ' && article.content.audioBase64 && (
        <AudioPlayer 
          audioBase64={article.content.audioBase64} 
          segments={article.content.segments}
          onActiveSegmentChange={setActiveSegmentIndex}
        />
      )}
    </div>
  );
};

// --- Subcomponents ---

// Audio Player Component
interface AudioPlayerProps {
  audioBase64: string;
  segments: Segment[];
  onActiveSegmentChange: (index: number) => void;
}

const AudioPlayer: React.FC<AudioPlayerProps> = ({ audioBase64, segments, onActiveSegmentChange }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [segmentRanges, setSegmentRanges] = useState<{start: number, end: number}[]>([]);

  useEffect(() => {
    // Set slower playback rate for better learning experience
    if (audioRef.current) {
      audioRef.current.playbackRate = 0.85;
    }
  }, [audioBase64]);

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      const currentTime = audioRef.current.currentTime;
      setProgress(currentTime);

      // Determine active segment based on time ranges
      if (segmentRanges.length > 0) {
        const activeIdx = segmentRanges.findIndex(range => currentTime >= range.start && currentTime < range.end);
        onActiveSegmentChange(activeIdx);
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      const audioDuration = audioRef.current.duration;
      setDuration(audioDuration);
      
      // Calculate estimated time ranges for each segment
      // This assumes the speaking rate is relatively constant across the text.
      // 1. Calculate total length of "speakable" text (stripping markdown)
      const cleanSegments = segments.map(s => s.english.replace(/\*\*/g, ''));
      const totalLength = cleanSegments.reduce((acc, s) => acc + s.length, 0);
      
      // 2. Map start/end times proportionally
      let accumulatedLength = 0;
      const ranges = cleanSegments.map(text => {
        const startRatio = accumulatedLength / totalLength;
        accumulatedLength += text.length;
        const endRatio = accumulatedLength / totalLength;
        
        return {
          start: startRatio * audioDuration,
          end: endRatio * audioDuration
        };
      });
      
      setSegmentRanges(ranges);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = Number(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setProgress(time);
    }
  };

  const formatTime = (time: number) => {
    const min = Math.floor(time / 60);
    const sec = Math.floor(time % 60);
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
  };

  return (
    <div className="fixed bottom-6 left-4 right-4 z-40 flex justify-center">
      <div className="bg-white/90 backdrop-blur-md border border-gray-200/50 shadow-2xl rounded-full p-2 pl-3 pr-4 flex items-center gap-3 max-w-lg w-full">
        <audio 
          ref={audioRef} 
          src={`data:audio/wav;base64,${audioBase64}`} 
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={() => {
            setIsPlaying(false);
            onActiveSegmentChange(-1);
          }}
        />
        
        <button 
          onClick={togglePlay}
          className="w-10 h-10 flex items-center justify-center bg-slate-900 text-white rounded-full hover:bg-indigo-600 transition-colors shadow-lg flex-shrink-0"
        >
          {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>

        <div className="flex-1 flex flex-col justify-center min-w-0">
          <div className="flex justify-between text-[10px] text-slate-500 font-bold mb-1 px-0.5">
            <span>{formatTime(progress)}</span>
            <span>{formatTime(duration)}</span>
          </div>
          <input 
            type="range" 
            min="0" 
            max={duration || 100} 
            value={progress} 
            onChange={handleSeek}
            className="w-full h-1 bg-gray-200 rounded-full appearance-none cursor-pointer accent-indigo-600 hover:accent-indigo-700"
          />
        </div>
      </div>
    </div>
  );
};

// Word Definition Popover
const DefinitionPopover: React.FC<{ 
  word: string; 
  context: string;
  onClose: () => void;
  position: { x: number, y: number }
}> = ({ word, context, onClose, position }) => {
  const [definition, setDefinition] = useState<WordDefinition | null>(null);

  useEffect(() => {
    let mounted = true;
    lookupWord(word, context).then(def => {
      if (mounted) setDefinition(def);
    });
    return () => { mounted = false; };
  }, [word, context]);

  const playPronunciation = () => {
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = 'en-US';
    window.speechSynthesis.speak(utterance);
  };

  return (
    <>
      <div className="fixed inset-0 z-40 bg-transparent" onClick={onClose} />
      <div 
        className="absolute z-50 bg-white rounded-xl shadow-xl border border-gray-200 p-4 w-64 animate-in fade-in zoom-in-95 duration-200"
        style={{ 
          top: position.y + 24, 
          left: Math.min(position.x - 100, window.innerWidth - 280), // Prevent overflow
        }}
      >
        <button onClick={onClose} className="absolute top-2 right-2 text-gray-400 hover:text-gray-600">
          <X className="w-4 h-4" />
        </button>
        
        {!definition ? (
          <div className="flex items-center justify-center py-4">
             <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h4 className="text-xl font-bold text-slate-900">{definition.word}</h4>
              <button onClick={playPronunciation} className="text-indigo-600 hover:bg-indigo-50 p-1 rounded-full">
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-2 text-xs mb-3">
              <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 font-mono">{definition.pronunciation}</span>
              <span className="bg-indigo-50 px-1.5 py-0.5 rounded text-indigo-700 font-semibold">{definition.type}</span>
            </div>
            <p className="text-slate-700 text-sm font-medium">{definition.meaning}</p>
          </div>
        )}
      </div>
    </>
  );
};


const ReadingView: React.FC<{ article: Article, activeSegmentIndex: number }> = ({ article, activeSegmentIndex }) => {
  const content = article.content!;
  const [selectedWord, setSelectedWord] = useState<{ word: string, context: string, x: number, y: number } | null>(null);

  const playTTS = (text: string) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.9;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  // Interactive Text Renderer
  const InteractiveParagraph: React.FC<{ text: string }> = ({ text }) => {
    const words = text.split(/(\s+)/); 

    const handleWordClick = (e: React.MouseEvent, rawWord: string) => {
      e.stopPropagation();
      const cleanWord = rawWord.replace(/[^a-zA-Z]/g, '');
      if (cleanWord.length > 1) {
        const rect = (e.target as HTMLElement).getBoundingClientRect();
        setSelectedWord({
          word: cleanWord,
          context: text,
          x: rect.left + window.scrollX,
          y: rect.top + window.scrollY
        });
      }
    };

    return (
      <span className="relative">
        {words.map((part, i) => {
          if (part.startsWith('**') && part.endsWith('**')) {
             const word = part.slice(2, -2);
             return (
               <span 
                 key={i}
                 className="text-indigo-700 font-bold bg-indigo-50 px-0.5 rounded cursor-pointer border-b border-indigo-200 hover:bg-indigo-100"
                 onClick={(e) => handleWordClick(e, word)}
               >
                 {word}
               </span>
             )
          }
          if (/[a-zA-Z]/.test(part)) {
             return (
               <span 
                 key={i} 
                 className="cursor-pointer hover:bg-yellow-100 hover:text-slate-900 transition-colors rounded-sm"
                 onClick={(e) => handleWordClick(e, part)}
               >
                 {part}
               </span>
             );
          }
          return <span key={i}>{part}</span>;
        })}
      </span>
    );
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {selectedWord && (
        <DefinitionPopover 
          word={selectedWord.word} 
          context={selectedWord.context}
          position={{ x: selectedWord.x, y: selectedWord.y }} 
          onClose={() => setSelectedWord(null)} 
        />
      )}

      {/* Article Header */}
      <div className="space-y-4 mb-8">
        <span className="inline-block px-3 py-1 bg-indigo-50 text-indigo-600 rounded-full text-xs font-bold uppercase tracking-wide">
          {article.category}
        </span>
        <h1 className="text-3xl md:text-4xl font-bold text-slate-900 font-serif leading-tight">
          {article.title}
        </h1>
        <div className="flex items-center gap-4 text-slate-500 text-sm">
           <span>{article.difficulty}</span>
           <span>•</span>
           <span>{new Date(article.date).toLocaleDateString()}</span>
        </div>
        <img 
          src={`https://picsum.photos/seed/${article.id}/800/400`} 
          alt="Cover" 
          className="w-full h-48 md:h-64 object-cover rounded-xl shadow-md"
        />
      </div>

      {/* Content Segments */}
      <div className="space-y-8">
        {content.segments.map((segment, idx) => (
          <div 
            key={idx} 
            className={`group rounded-xl p-4 -mx-4 transition-all duration-500 ${
              idx === activeSegmentIndex 
                ? 'bg-indigo-50/70 ring-1 ring-indigo-200 shadow-sm' 
                : 'hover:bg-slate-50'
            }`}
          >
            <p className="text-lg md:text-xl text-slate-800 leading-relaxed font-serif mb-3">
              <InteractiveParagraph text={segment.english} />
            </p>
            <p className={`text-sm md:text-base leading-relaxed pl-4 border-l-2 transition-colors duration-300 ${
              idx === activeSegmentIndex 
                ? 'text-indigo-800/80 border-indigo-400' 
                : 'text-slate-500 border-slate-200 group-hover:border-indigo-300'
            }`}>
              {segment.chinese}
            </p>
          </div>
        ))}
      </div>

      {/* Vocabulary Section */}
      <div className="mt-12 pt-8 border-t border-gray-100">
        <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-indigo-600" />
          Key Vocabulary
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {content.vocabulary.map((vocab, idx) => (
            <div key={idx} className="bg-slate-50 p-4 rounded-xl border border-slate-100 hover:border-indigo-200 transition-all">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h4 className="font-bold text-lg text-slate-900">{vocab.word}</h4>
                  <span className="text-sm text-slate-500 font-mono">{vocab.pronunciation}</span>
                </div>
                <button 
                  onClick={() => playTTS(vocab.word)}
                  className="p-2 text-indigo-500 hover:bg-indigo-100 rounded-full transition-colors"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>
              <p className="text-slate-700 text-sm font-medium mb-1">{vocab.meaning}</p>
              <p className="text-slate-500 text-xs italic">"{vocab.example}"</p>
            </div>
          ))}
        </div>
      </div>

      {/* Grammar / Key Sentences Section */}
      {content.grammar && content.grammar.length > 0 && (
        <div className="mt-12 pt-8 border-t border-gray-100">
          <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-indigo-600" />
            Key Sentences & Grammar
          </h3>
          <div className="space-y-8">
            {content.grammar.map((item, idx) => (
              <div key={idx} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                {/* Header: Sentence */}
                <div className="p-5 bg-gray-50 border-b border-gray-100">
                   <div className="flex gap-3">
                      <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center bg-indigo-600 text-white font-bold rounded-lg text-sm">
                        {idx + 1}
                      </div>
                      <div>
                        <p className="text-lg font-serif font-medium text-slate-900 mb-1">{item.sentence}</p>
                        <p className="text-slate-500 text-sm">{item.translation}</p>
                      </div>
                   </div>
                </div>

                <div className="p-5 space-y-6">
                  {/* Core Reason */}
                  <div className="bg-indigo-50/50 p-4 rounded-lg border border-indigo-100">
                    <h4 className="text-sm font-bold text-indigo-800 mb-2 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" />
                      核心原因
                    </h4>
                    <p className="text-slate-700 text-sm leading-relaxed">
                      {item.coreReason}
                    </p>
                  </div>

                  {/* Analysis Points */}
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 mb-3">关键语法解析</h4>
                    <ul className="space-y-2">
                      {item.analysisPoints && item.analysisPoints.map((point, pIdx) => (
                        <li key={pIdx} className="flex gap-2 text-sm text-slate-600">
                          <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-slate-400 flex-shrink-0"></span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Comparative Examples */}
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 mb-3">同类例句</h4>
                    <div className="space-y-3">
                      {item.examples && item.examples.map((ex, eIdx) => (
                        <div key={eIdx} className="flex gap-3 text-sm">
                           <div className="mt-0.5">
                             {ex.label === 'Correct' && <CheckCircle className="w-5 h-5 text-green-500" />}
                             {ex.label === 'Incorrect' && <XCircle className="w-5 h-5 text-red-500" />}
                             {ex.label === 'Variation' && <BookOpen className="w-5 h-5 text-indigo-400" />}
                           </div>
                           <div>
                             <p className="text-slate-800 font-medium">
                               {ex.sentence}
                             </p>
                             {ex.explanation && (
                               <p className="text-slate-500 text-xs mt-0.5">
                                 {ex.explanation}
                               </p>
                             )}
                           </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const QuizView: React.FC<{ quiz: QuizQuestion[] }> = ({ quiz }) => {
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);

  const question = quiz[currentQuestionIdx];
  const isCorrect = selectedOption === question.correctAnswerIndex;

  const handleSelect = (idx: number) => {
    if (isAnswered) return;
    setSelectedOption(idx);
    setIsAnswered(true);
  };

  const nextQuestion = () => {
    if (currentQuestionIdx < quiz.length - 1) {
      setCurrentQuestionIdx(prev => prev + 1);
      setSelectedOption(null);
      setIsAnswered(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto py-8">
      {/* Progress */}
      <div className="mb-8 flex items-center justify-between text-sm font-medium text-slate-400">
        <span>Question {currentQuestionIdx + 1} of {quiz.length}</span>
        <div className="flex gap-1">
          {quiz.map((_, idx) => (
            <div 
              key={idx} 
              className={`h-1.5 w-6 rounded-full transition-colors ${idx === currentQuestionIdx ? 'bg-indigo-600' : idx < currentQuestionIdx ? 'bg-green-500' : 'bg-gray-200'}`}
            />
          ))}
        </div>
      </div>

      {/* Question Card */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden relative min-h-[400px] flex flex-col">
        <div className="p-6 md:p-8 flex-grow">
          <h3 className="text-xl font-bold text-slate-900 mb-6 leading-snug">
            {question.question}
          </h3>

          <div className="space-y-3">
            {question.options.map((option, idx) => {
              let btnClass = "w-full text-left p-4 rounded-xl border-2 transition-all duration-200 font-medium ";
              
              if (isAnswered) {
                if (idx === question.correctAnswerIndex) {
                  btnClass += "border-green-500 bg-green-50 text-green-800"; // Correct
                } else if (idx === selectedOption) {
                  btnClass += "border-red-500 bg-red-50 text-red-800"; // Wrong selected
                } else {
                  btnClass += "border-gray-100 text-gray-400 opacity-50"; // Others
                }
              } else {
                 btnClass += "border-gray-100 hover:border-indigo-200 hover:bg-indigo-50 text-slate-700";
              }

              return (
                <button
                  key={idx}
                  onClick={() => handleSelect(idx)}
                  className={btnClass}
                  disabled={isAnswered}
                >
                  <div className="flex items-center justify-between">
                    <span>{String.fromCharCode(65 + idx)}. {option}</span>
                    {isAnswered && idx === question.correctAnswerIndex && <CheckCircle className="w-5 h-5 text-green-600" />}
                    {isAnswered && idx === selectedOption && idx !== question.correctAnswerIndex && <XCircle className="w-5 h-5 text-red-600" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        
        {/* Explanation & Next */}
        {isAnswered && (
          <div className="bg-slate-50 p-6 border-t border-gray-100 animate-in slide-in-from-bottom-5">
             <div className="mb-4">
               <span className={`text-sm font-bold uppercase tracking-wider ${isCorrect ? 'text-green-600' : 'text-red-500'}`}>
                 {isCorrect ? 'Correct!' : 'Incorrect'}
               </span>
               <p className="text-slate-600 mt-1 text-sm leading-relaxed">
                 <span className="font-semibold">Explanation:</span> {question.explanation}
               </p>
             </div>
             
             {currentQuestionIdx < quiz.length - 1 ? (
                <button 
                  onClick={nextQuestion}
                  className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
                >
                  Next Question <ArrowRight className="w-4 h-4" />
                </button>
             ) : (
                <div className="text-center py-2 text-indigo-600 font-bold">
                  Quiz Completed! 🎉
                </div>
             )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ArticleDetail;