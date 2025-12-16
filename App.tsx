
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { generateBiography } from './services/geminiService';
import { LoadingState, SearchResult } from './types';
import { ProfileDisplay } from './components/ProfileDisplay';
import { POPULAR_NAMES } from './constants';

const HISTORY_KEY = 'somali_archivist_search_history';

const App: React.FC = () => {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<LoadingState>(LoadingState.IDLE);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Consulting global archives...');

  // Initialize history from localStorage
  const [history, setHistory] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(HISTORY_KEY);
        return stored ? JSON.parse(stored) : [];
      } catch (e) {
        console.error("Failed to parse history", e);
        return [];
      }
    }
    return [];
  });

  // Pick random trending keywords on mount
  const trendingKeywords = useMemo(() => {
    return [...POPULAR_NAMES]
      .sort(() => 0.5 - Math.random())
      .slice(0, 5);
  }, []);

  // Cycle loading messages
  useEffect(() => {
    let interval: any;
    if (status === LoadingState.SEARCHING) {
      const messages = [
        "Consulting Global Archives...",
        "Scanning Social Media (Facebook, X, TikTok)...",
        "Analyzing YouTube Video Metadata...",
        "Verifying Facts (Ka hortagga Mala-awaalka)...",
        "Translating Foreign Sources to Somali...",
        "Synthesizing Modern Encyclopedia Entry...",
        "Finalizing Brand Document...",
      ];
      let i = 0;
      setLoadingMessage(messages[0]);
      interval = setInterval(() => {
        i = (i + 1) % messages.length;
        setLoadingMessage(messages[i]);
      }, 2000); 
    }
    return () => clearInterval(interval);
  }, [status]);

  const updateHistory = useCallback((newQuery: string) => {
    setHistory(prev => {
      // Remove duplicate (case-insensitive) to avoid clutter
      const filtered = prev.filter(item => item.toLowerCase() !== newQuery.toLowerCase());
      // Add new query to the top and limit to 5
      const updated = [newQuery, ...filtered].slice(0, 5);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    localStorage.removeItem(HISTORY_KEY);
  }, []);

  const executeSearch = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) return;

    // Update input to match the current execution (useful for history clicks)
    setQuery(searchQuery);
    setShowSuggestions(false); // Ensure suggestions are closed
    
    setStatus(LoadingState.SEARCHING);
    setError(null);
    setResult(null);

    // Save to history immediately
    updateHistory(searchQuery);

    try {
      const data = await generateBiography(searchQuery);
      setResult(data);
      setStatus(LoadingState.COMPLETE);
    } catch (err: any) {
      console.error(err);
      
      let errorMessage = "Waxaa dhacay cilad farsamo. Fadlan isku day markale."; // Default generic error
      let fullErrorString = "";

      // Safe error parsing to handle Error objects, strings, and JSON objects
      if (err instanceof Error) {
        fullErrorString = err.message;
      } else if (typeof err === 'object') {
        fullErrorString = JSON.stringify(err);
      } else {
        fullErrorString = String(err);
      }

      if (fullErrorString.includes("API Key is missing") || fullErrorString.includes("API_KEY_INVALID")) {
        errorMessage = "API Key khalad ah: Fadlan hubi in API Key-gu sax yahay. (Invalid API Key)";
      } else if (fullErrorString.includes("403") || fullErrorString.includes("PERMISSION_DENIED")) {
        errorMessage = "Cilad Ogolaansho (403): API Key-gu ma shaqeynayo. Fadlan hubi in biilasha (Billing) u furan yihiin project-kaaga Google Cloud, ama sameyso API key cusub.";
      } else if (fullErrorString.includes("429") || fullErrorString.includes("RESOURCE_EXHAUSTED")) {
        errorMessage = "Nidaamka waa la hakiyay (429): Waxaan gaarnay xadka isticmaalka (Quota Exceeded). Fadlan sug wax yar oo dib isku day, ama hubi qaabka biilasha ee Google Cloud.";
      } else if (fullErrorString.includes("500") || fullErrorString.includes("INTERNAL") || fullErrorString.includes("Rpc failed") || fullErrorString.includes("xhr error")) {
        errorMessage = "Cilad Internet/Server (500): Xiriirka ayaa go'ay ama server-ka ayaa mashquul ah. Fadlan hubi internet-kaaga oo isku day markale.";
      } else if (fullErrorString.includes("SAFETY") || fullErrorString.includes("blocked")) {
        errorMessage = "Badqabka (Safety): Nuxurka la codsaday wuxuu jebinayaa shuruucda badqabka ee Google.";
      } else if (fullErrorString.includes("Candidate was stopped")) {
        errorMessage = "Jawaabta waa la joojiyay (Candidate Stopped). Tani waxay ka dhalan kartaa xadgudub shuruucda badqabka (Content Policy) ama xaalad aan la filayn oo dhanka model-ka ah.";
      } else if (fullErrorString.includes("GoogleSearch") || fullErrorString.includes("Grounding")) {
        errorMessage = "Cilad Raadinta (Search Error): Ma awoodin inaan xogta ka soo saarno Google Search.";
      } else if (fullErrorString.includes("fetch failed") || fullErrorString.includes("Network") || fullErrorString.includes("Failed to fetch")) {
        errorMessage = "Cilad Internet: Fadlan hubi in aad internet leedahay.";
      }
      
      setError(errorMessage);
      setStatus(LoadingState.ERROR);
    }
  }, [updateHistory]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(query);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);

    if (value.trim()) {
      const filtered = POPULAR_NAMES.filter(name => 
        name.toLowerCase().includes(value.toLowerCase())
      ).slice(0, 6);
      setSuggestions(filtered);
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  };

  const handleInputFocus = () => {
    if (query.trim() && suggestions.length > 0) {
      setShowSuggestions(true);
    } else if (query.trim()) {
      // Re-filter if coming back to a populated input
       const filtered = POPULAR_NAMES.filter(name => 
        name.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 6);
      setSuggestions(filtered);
      if (filtered.length > 0) setShowSuggestions(true);
    }
  };

  const selectSuggestion = (name: string) => {
    setQuery(name);
    setShowSuggestions(false);
    executeSearch(name);
  };

  return (
    <div className="min-h-screen flex flex-col font-sans selection:bg-brand-200 selection:text-brand-900">
      
      {/* Header - Glassmorphism */}
      <header className="bg-white/80 backdrop-blur-md border-b border-brand-200/60 py-4 sticky top-0 z-20 shadow-sm transition-all">
        <div className="max-w-6xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 select-none cursor-pointer" onClick={() => window.location.reload()}>
             <div className="w-10 h-10 bg-brand-900 text-brand-50 flex items-center justify-center rounded-sm font-serif text-xl font-bold shadow-md border border-brand-700">
               So
             </div>
             <div>
               <h1 className="text-lg font-bold text-brand-900 leading-none tracking-tight font-serif">Somali Digital Archivist</h1>
               <p className="text-[10px] text-brand-500 mt-1 uppercase tracking-widest font-medium">Research & Branding Registry</p>
             </div>
          </div>
          
          <form onSubmit={handleSearchSubmit} className="w-full md:w-[450px] flex flex-col gap-2 relative z-30">
            <div className="relative group w-full">
              <input
                type="text"
                value={query}
                onChange={handleInputChange}
                onFocus={handleInputFocus}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                placeholder="Search Archive (e.g. Hormuud Telecom, President Hassan)"
                className="w-full bg-white border border-brand-200 rounded shadow-sm px-4 py-3 pl-11 text-sm text-brand-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all placeholder:text-brand-400 placeholder:font-serif placeholder:italic"
                disabled={status === LoadingState.SEARCHING}
                autoComplete="off"
              />
              <svg 
                className="absolute left-3.5 top-3.5 text-brand-400 w-5 h-5 group-focus-within:text-brand-800 transition-colors"
                xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              {query && (
                <button 
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-14 top-2 text-brand-300 hover:text-brand-500 p-1"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                </button>
              )}
              <button 
                type="submit"
                disabled={status === LoadingState.SEARCHING || !query.trim()}
                className="absolute right-1.5 top-1.5 bg-brand-900 text-white text-xs font-medium px-4 py-1.5 rounded-sm hover:bg-brand-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
              >
                Search
              </button>

              {/* Autocomplete Dropdown */}
              {showSuggestions && suggestions.length > 0 && (
                <ul className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-brand-100 rounded-sm shadow-xl z-50 max-h-72 overflow-y-auto divide-y divide-brand-50">
                    {suggestions.map((name, index) => (
                        <li 
                            key={index}
                            onMouseDown={(e) => {
                                e.preventDefault(); // Prevent input blur from firing before click
                                selectSuggestion(name);
                            }}
                            className="px-4 py-3 hover:bg-brand-50 cursor-pointer text-sm text-brand-800 flex items-center justify-between group transition-colors"
                        >
                            <span className="font-medium">{name}</span>
                            <svg className="w-3 h-3 text-brand-300 opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                        </li>
                    ))}
                </ul>
              )}
            </div>
            
            {/* Search History Chips */}
            {history.length > 0 && (
              <div className="flex flex-wrap gap-2 items-center px-1">
                <span className="text-[10px] uppercase tracking-wider text-brand-400 font-bold">Recent:</span>
                {history.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => executeSearch(item)}
                    disabled={status === LoadingState.SEARCHING}
                    className="text-[11px] bg-white hover:bg-brand-50 text-brand-600 border border-brand-200 rounded-sm px-2 py-0.5 transition-colors truncate max-w-[120px] shadow-sm"
                    title={`Re-run search for ${item}`}
                  >
                    {item}
                  </button>
                ))}
                <button 
                  type="button" 
                  onClick={clearHistory}
                  className="text-[10px] text-brand-300 hover:text-red-600 underline ml-1 decoration-dotted"
                  title="Clear history"
                >
                  Clear
                </button>
              </div>
            )}
          </form>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow p-4 md:p-8 relative">
        
        {/* Initial State */}
        {status === LoadingState.IDLE && (
          <div className="text-center mt-12 md:mt-24 max-w-xl mx-auto">
            <div className="w-20 h-20 mx-auto bg-white border border-brand-200 rounded-full flex items-center justify-center mb-6 text-brand-600 shadow-sm relative">
               <div className="absolute inset-0 rounded-full border border-brand-100 scale-110 opacity-50"></div>
               <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
            </div>
            <h3 className="text-2xl font-serif font-bold text-brand-900 mb-3 tracking-tight">Access the Somali Archive</h3>
            <p className="text-brand-600 text-sm md:text-base leading-relaxed mb-8 max-w-md mx-auto">
              Generate comprehensive, verified dossiers for Somali public figures, companies, and historical events using real-time archival intelligence.
            </p>
            
            {/* Trending / Suggested Keywords */}
            <div className="flex flex-col items-center gap-3">
              <span className="text-[10px] text-brand-400 font-bold uppercase tracking-widest">Trending Archives</span>
              <div className="flex flex-wrap justify-center gap-2">
                {trendingKeywords.map((keyword, idx) => (
                  <button
                    key={idx}
                    onClick={() => executeSearch(keyword)}
                    className="text-xs font-medium px-4 py-1.5 bg-white border border-brand-200 rounded-full text-brand-700 hover:border-brand-400 hover:text-brand-900 hover:shadow-md transition-all duration-300"
                  >
                    {keyword}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Loading State */}
        {status === LoadingState.SEARCHING && (
          <div className="w-full max-w-3xl mx-auto mt-12">
            <div className="flex flex-col items-center justify-center mb-12">
                 <div className="relative mb-6">
                   <div className="w-16 h-16 border-4 border-brand-100 border-t-brand-900 rounded-full animate-spin"></div>
                   <div className="absolute top-0 left-0 w-16 h-16 border-4 border-transparent border-b-brand-400 rounded-full animate-spin" style={{ animationDuration: '2s', animationDirection: 'reverse' }}></div>
                   <div className="absolute inset-0 flex items-center justify-center">
                     <div className="w-2 h-2 bg-brand-900 rounded-full"></div>
                   </div>
                 </div>
                 <h4 className="text-brand-900 font-serif font-bold text-lg animate-pulse">{loadingMessage}</h4>
                 <p className="text-brand-500 text-xs mt-2 uppercase tracking-wider">Please wait while we verify data</p>
            </div>
            
            {/* Skeleton Document */}
            <div className="bg-white shadow-xl border border-brand-100 rounded-sm p-12 opacity-60 max-w-2xl mx-auto relative overflow-hidden">
               <div className="absolute top-0 left-0 w-full h-1 bg-brand-200"></div>
               <div className="h-8 bg-brand-100 rounded w-2/3 mb-8 animate-pulse"></div>
               <div className="h-4 bg-brand-50 rounded w-full mb-3 animate-pulse"></div>
               <div className="h-4 bg-brand-50 rounded w-5/6 mb-3 animate-pulse"></div>
               <div className="h-4 bg-brand-50 rounded w-4/5 mb-12 animate-pulse"></div>
               
               <div className="grid grid-cols-2 gap-6 mb-8">
                  <div className="h-20 bg-brand-50 rounded animate-pulse"></div>
                  <div className="h-20 bg-brand-50 rounded animate-pulse"></div>
               </div>

               <div className="h-6 bg-brand-100 rounded w-1/3 mb-4 animate-pulse"></div>
               <div className="h-4 bg-brand-50 rounded w-full mb-2 animate-pulse"></div>
               <div className="h-4 bg-brand-50 rounded w-full mb-2 animate-pulse"></div>
            </div>
          </div>
        )}

        {/* Error State */}
        {status === LoadingState.ERROR && error && (
          <div className={`max-w-xl mx-auto mt-16 p-8 rounded-sm shadow-lg flex flex-col items-center text-center border-l-4 ${error.includes("429") ? 'bg-amber-50 border-amber-500 text-amber-900' : 'bg-white border-red-500 text-brand-900'}`}>
            <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${error.includes("429") ? 'bg-amber-100 text-amber-600' : 'bg-red-50 text-red-500'}`}>
               <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
               </svg>
            </div>
            <h3 className="font-bold text-xl mb-2 font-serif uppercase tracking-wide">
              {error.includes("429") ? "Service Notice (Ogeysiis)" : "Unable to Retrieve Record"}
            </h3>
            <p className={`${error.includes("429") ? 'text-amber-800' : 'text-brand-600'} mb-6 leading-relaxed`}>{error}</p>
            <button 
              onClick={() => executeSearch(query)}
              className={`${error.includes("429") ? 'bg-amber-700 hover:bg-amber-800' : 'bg-brand-900 hover:bg-brand-800'} text-white px-6 py-2 rounded-sm text-sm font-medium transition-colors shadow-sm`}
            >
              Retry Search
            </button>
          </div>
        )}

        {/* Success State */}
        {status === LoadingState.COMPLETE && result && (
          <div className="animate-fade-in-up">
            <ProfileDisplay data={result} />
          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="border-t border-brand-200 bg-white/50 py-8 text-center text-brand-400 text-xs">
        <p className="mb-2 font-serif text-brand-500">Somali Digital Archivist</p>
        <p className="opacity-70">© {new Date().getFullYear()} Powered by Gemini 2.5 & Google Search Grounding.</p>
      </footer>

    </div>
  );
};

export default App;
