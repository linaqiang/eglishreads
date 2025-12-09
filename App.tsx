import React, { useState, useEffect } from 'react';
import ArticleList from './components/ArticleList';
import ArticleDetail from './components/ArticleDetail';
import LoadingScreen from './components/LoadingScreen';
import { Article, ViewState } from './types';
import { generateDailyTopics, generateArticleContent, generateRandomTopic, generateTextToSpeech } from './services/geminiService';

const App: React.FC = () => {
  const [view, setView] = useState<ViewState>('LIST');
  const [articles, setArticles] = useState<Article[]>([]);
  const [currentArticle, setCurrentArticle] = useState<Article | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadingMessage, setLoadingMessage] = useState<string>('');

  // Initial Data Load
  useEffect(() => {
    const loadInitialData = async () => {
      setLoadingMessage("Curating your reading history...");
      
      // 1. Generate Today's topics (API)
      const topicsPromise = generateDailyTopics(3);
      
      // 2. Mock Past 5 Days (Local for speed)
      // In a real app, this would fetch from a database.
      const pastDaysData: Article[] = [];
      const now = new Date();
      
      const sampleTopics = [
        { title: 'The Psychology of Color', cat: 'Psychology', diff: 'IELTS 6.5', key: 'art' },
        { title: 'Sustainable Farming', cat: 'Food', diff: 'CET-6', key: 'farm' },
        { title: 'Minimalist Living', cat: 'Culture', diff: 'IELTS 6.0', key: 'room' },
        { title: 'AI in Medicine', cat: 'Technology', diff: 'IELTS 7.0', key: 'robot' },
        { title: 'Solo Travel Guide', cat: 'Travel', diff: 'CET-6', key: 'map' },
        { title: 'Parenting in Digital Age', cat: 'Family', diff: 'IELTS 6.0', key: 'child' },
        { title: 'Coffee Culture', cat: 'Food', diff: 'IELTS 6.0', key: 'coffee' },
        { title: 'History of Jazz', cat: 'Culture', diff: 'IELTS 7.0', key: 'sax' },
        { title: 'Urban Gardening', cat: 'Lifestyle', diff: 'CET-6', key: 'plant' },
        { title: 'Blockchain Basics', cat: 'Technology', diff: 'IELTS 6.5', key: 'code' },
        { title: 'Cross-Cultural Etiquette', cat: 'Culture', diff: 'IELTS 6.5', key: 'handshake' },
        { title: 'The Science of Sleep', cat: 'Health', diff: 'CET-6', key: 'bed' },
        { title: 'Future of Transportation', cat: 'Technology', diff: 'IELTS 7.0', key: 'train' },
        { title: 'Traditional Italian Cuisine', cat: 'Food', diff: 'IELTS 6.0', key: 'pasta' },
        { title: 'Effective Communication', cat: 'Work', diff: 'CET-6', key: 'meeting' },
      ];

      for (let i = 1; i <= 5; i++) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        
        // Add 3 mock articles per day (updated from 2)
        for (let j = 0; j < 3; j++) {
           const topic = sampleTopics[(i * 3 + j) % sampleTopics.length];
           pastDaysData.push({
             id: `past-${dateStr}-${j}`,
             date: dateStr,
             title: topic.title,
             summary: `A fascinating look into ${topic.title.toLowerCase()} and its impact on modern life.`,
             category: topic.cat,
             difficulty: topic.diff,
             coverKeyword: topic.key,
             isToday: false,
           });
        }
      }

      const todayTopics = await topicsPromise;
      const todayStr = now.toISOString().split('T')[0];
      
      const todayArticles: Article[] = todayTopics.map((topic, index) => ({
        ...topic,
        id: `today-${index}-${Date.now()}`,
        date: todayStr,
        isToday: true,
      }));

      setArticles([...todayArticles, ...pastDaysData]);
      setIsLoading(false);
    };

    loadInitialData();
  }, []);

  const handleSelectArticle = async (article: Article) => {
    // If article already has content, just view it
    if (article.content) {
      setCurrentArticle(article);
      setView('DETAIL');
      return;
    }

    // Otherwise, generate content on the fly
    setIsLoading(true);
    setLoadingMessage(`Writing "${article.title}"...`);
    setView('LOADING_CONTENT'); 

    try {
      // Parallel execution for content + audio to save perceived time, 
      // but content is needed for audio text usually.
      // Let's get content first.
      const content = await generateArticleContent(article.title, article.category);
      
      // Generate Audio for the full text
      setLoadingMessage("Recording audio...");
      const fullText = content.segments.map(s => s.english.replace(/\*\*/g, '')).join(' '); // remove bold markers
      
      try {
        const audioBase64 = await generateTextToSpeech(fullText);
        content.audioBase64 = audioBase64;
      } catch (audioError) {
        console.warn("Audio generation failed, proceeding without audio", audioError);
      }
      
      const updatedArticle = { ...article, content };
      
      setArticles(prev => prev.map(a => a.id === article.id ? updatedArticle : a));
      setCurrentArticle(updatedArticle);
      setView('DETAIL');
    } catch (error) {
      alert("Failed to generate content. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleInspireMe = async () => {
    setIsLoading(true);
    setLoadingMessage("Consulting the muse...");
    
    try {
      // 1. Get a random topic
      const topic = await generateRandomTopic();
      
      // 2. Generate content immediately
      setLoadingMessage(`Writing a surprise story about ${topic.category}...`);
      const content = await generateArticleContent(topic.title, topic.category);

      // 3. Audio
      setLoadingMessage("Recording audio...");
      const fullText = content.segments.map(s => s.english.replace(/\*\*/g, '')).join(' ');
      try {
         content.audioBase64 = await generateTextToSpeech(fullText);
      } catch (e) { console.warn("No audio"); }

      const newArticle: Article = {
        ...topic,
        id: `inspire-${Date.now()}`,
        date: new Date().toISOString().split('T')[0],
        isToday: true,
        content: content
      };

      setArticles(prev => [newArticle, ...prev]);
      setCurrentArticle(newArticle);
      setView('DETAIL');

    } catch (error) {
      console.error(error);
      alert("Inspiration failed today. Try picking a card!");
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    setView('LIST');
    setCurrentArticle(null);
  };

  return (
    <div className="min-h-screen bg-gray-50 text-slate-800">
      {isLoading && <LoadingScreen message={loadingMessage} />}
      
      {view === 'LIST' && (
        <ArticleList 
          articles={articles} 
          onSelectArticle={handleSelectArticle} 
          onInspireMe={handleInspireMe}
        />
      )}

      {view === 'DETAIL' && currentArticle && (
        <ArticleDetail 
          article={currentArticle} 
          onBack={handleBack} 
        />
      )}
    </div>
  );
};

export default App;