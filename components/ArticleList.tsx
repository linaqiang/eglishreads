import React from 'react';
import { Article } from '../types';
import { Calendar, Clock, BookOpen, Sparkles } from 'lucide-react';

interface ArticleListProps {
  articles: Article[];
  onSelectArticle: (article: Article) => void;
  onInspireMe: () => void;
}

const ArticleList: React.FC<ArticleListProps> = ({ articles, onSelectArticle, onInspireMe }) => {
  // Group by date
  const today = new Date().toISOString().split('T')[0];
  
  const todayArticles = articles.filter(a => a.date === today);
  const pastArticles = articles.filter(a => a.date !== today);

  // Group past articles by date
  const pastGroups: { date: string; articles: Article[] }[] = [];
  pastArticles.forEach(article => {
    let group = pastGroups.find(g => g.date === article.date);
    if (!group) {
      group = { date: article.date, articles: [] };
      pastGroups.push(group);
    }
    group.articles.push(article);
  });
  
  // Sort groups by date descending
  pastGroups.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Helper for formatted date
  const formatDateHeader = (dateStr: string) => {
    const date = new Date(dateStr);
    const todayDate = new Date();
    const diffTime = Math.abs(todayDate.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
    
    if (diffDays === 1) return "Yesterday";
    
    return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  };

  const getCoverUrl = (keyword: string, id: string) => {
    // Deterministic image URL
    return `https://picsum.photos/seed/${id}/800/600`;
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-24 space-y-12">
      {/* Header */}
      <div className="flex justify-between items-center border-b border-gray-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-indigo-600" />
            Daily Reader
          </h1>
          <p className="text-slate-500 text-sm mt-1">Your daily dose of English fluency</p>
        </div>
        <div className="text-right">
            <span className="block text-xs font-semibold uppercase text-slate-400 tracking-wider">Today</span>
            <span className="block text-slate-800 font-medium">{new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric'})}</span>
        </div>
      </div>

      {/* Today's Section */}
      <section>
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
           <Calendar className="w-5 h-5 text-indigo-500" />
           Today's Reads
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {todayArticles.map((article, index) => (
            <div 
              key={article.id}
              onClick={() => onSelectArticle(article)}
              className={`
                group cursor-pointer rounded-2xl overflow-hidden bg-white shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100
                ${index === 0 ? 'md:col-span-2 lg:col-span-2 row-span-2' : ''}
              `}
            >
              <div className={`relative overflow-hidden ${index === 0 ? 'h-64 md:h-80' : 'h-48'}`}>
                 <img 
                   src={getCoverUrl(article.coverKeyword, article.id)} 
                   alt={article.title}
                   className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700"
                 />
                 <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-90" />
                 
                 <div className="absolute top-4 left-4">
                   <span className="px-3 py-1 bg-white/20 backdrop-blur-md text-white text-xs font-semibold rounded-full border border-white/30">
                     {article.category}
                   </span>
                 </div>

                 <div className="absolute bottom-0 left-0 p-6 text-white w-full">
                   <h3 className={`${index === 0 ? 'text-2xl md:text-3xl' : 'text-xl'} font-bold leading-tight mb-2 font-serif`}>
                     {article.title}
                   </h3>
                   {index === 0 && (
                     <p className="text-gray-200 line-clamp-2 text-sm md:text-base mb-3 opacity-90">
                       {article.summary}
                     </p>
                   )}
                   <div className="flex items-center gap-4 text-xs font-medium text-gray-300">
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> 10 min</span>
                      <span className="bg-indigo-600 px-2 py-0.5 rounded text-white">{article.difficulty}</span>
                   </div>
                 </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Past Reads Section */}
      {pastGroups.map((group) => (
        <section key={group.date}>
          <h2 className="text-lg font-bold text-slate-400 mb-4 sticky top-0 bg-gray-50/95 backdrop-blur py-2 z-10">
            {formatDateHeader(group.date)}
          </h2>
          <div className="space-y-4">
            {group.articles.map(article => (
              <div 
                key={article.id} 
                onClick={() => onSelectArticle(article)}
                className="group flex bg-white rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer border border-gray-100 overflow-hidden h-32"
              >
                <div className="w-1/3 md:w-48 relative overflow-hidden">
                  <img 
                    src={getCoverUrl(article.coverKeyword, article.id)} 
                    alt={article.title}
                    className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="flex-1 p-4 flex flex-col justify-center">
                   <span className="text-xs font-semibold text-indigo-600 mb-1">{article.category}</span>
                   <h3 className="text-lg font-bold text-slate-800 leading-snug font-serif mb-1 line-clamp-2 group-hover:text-indigo-700 transition-colors">
                     {article.title}
                   </h3>
                   <div className="mt-auto flex items-center gap-2 text-xs text-slate-400">
                      <span>{article.difficulty}</span>
                      <span>•</span>
                      <span>10 min read</span>
                   </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      {/* Floating Action Button */}
      <button 
        onClick={onInspireMe}
        className="fixed bottom-8 right-6 z-40 bg-slate-900 text-white p-4 rounded-full shadow-2xl hover:bg-indigo-600 hover:scale-110 transition-all duration-300 flex items-center justify-center group"
        aria-label="Inspire Me"
      >
        <Sparkles className="w-6 h-6 group-hover:rotate-12 transition-transform" />
      </button>
    </div>
  );
};

export default ArticleList;