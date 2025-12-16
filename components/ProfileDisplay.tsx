
import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { SearchResult } from '../types';

interface ProfileDisplayProps {
  data: SearchResult;
}

// Enhanced SVG Area Chart Component
const StockChart: React.FC<{ data: { date: string; price: number }[] }> = ({ data }) => {
  if (!data || data.length < 2) return null;

  const width = 600;
  const height = 240;
  const padding = 40;

  const prices = data.map(d => d.price);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const priceRange = maxPrice - minPrice || 1; // avoid divide by zero

  // Calculate coordinates for the line
  const coordinates = data.map((d, index) => {
    const x = padding + (index / (data.length - 1)) * (width - 2 * padding);
    const y = height - padding - ((d.price - minPrice) / priceRange) * (height - 2 * padding);
    return { x, y, ...d };
  });

  const points = coordinates.map(c => `${c.x},${c.y}`).join(' ');
  
  // Close the path for the area fill
  const areaPoints = `
    ${padding},${height - padding} 
    ${points} 
    ${width - padding},${height - padding}
  `;

  return (
    <div className="mt-8 mb-8 p-6 bg-white border border-brand-200 rounded-sm shadow-sm relative overflow-hidden">
      <div className="absolute top-0 right-0 p-2 opacity-10 pointer-events-none">
         <svg width="64" height="64" viewBox="0 0 24 24" fill="currentColor" className="text-brand-900"><path d="M3 3v18h18V3H3zm16 16H5V5h14v14zM11 7h2v2h-2V7zm0 4h2v2h-2v-2zm0 4h2v2h-2v-2z"/></svg>
      </div>
      <h3 className="text-xs font-bold text-brand-800 uppercase tracking-widest mb-6 flex items-center gap-2 border-b border-brand-100 pb-2">
         <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"></polyline><polyline points="16 7 22 7 22 13"></polyline></svg>
         Market Performance (Last 14 Days)
      </h3>
      <div className="w-full overflow-x-auto pb-2">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto min-w-[500px]">
          <defs>
            <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8c8070" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#8c8070" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Grid Lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
             const y = height - padding - ratio * (height - 2 * padding);
             return (
               <line key={ratio} x1={padding} y1={y} x2={width - padding} y2={y} stroke="#e5e7eb" strokeDasharray="4 4" />
             )
          })}

          {/* Area Fill */}
          <polygon points={areaPoints} fill="url(#chartGradient)" />

          {/* Line Chart */}
          <polyline
            fill="none"
            stroke="#8c8070" // brand-500
            strokeWidth="2"
            points={points}
          />
          
          {/* Data Points & Tooltips */}
          {coordinates.map((c, index) => {
             return (
               <g key={index} className="group">
                  {/* Invisible hit area for easier hovering */}
                  <circle cx={c.x} cy={c.y} r="10" fill="transparent" />
                  
                  {/* Visible Dot */}
                  <circle cx={c.x} cy={c.y} r="4" fill="#fff" stroke="#8c8070" strokeWidth="2" className="transition-all group-hover:r-5 group-hover:fill-brand-500" />
                  
                  {/* Tooltip Group */}
                  <g className="opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" transform={`translate(0, -10)`}>
                    <rect 
                      x={c.x - 40} 
                      y={c.y - 45} 
                      width="80" 
                      height="35" 
                      rx="4" 
                      fill="#2d2923" 
                    />
                    {/* Tiny arrow pointing down */}
                    <path d={`M${c.x},${c.y - 10} L${c.x - 5},${c.y - 12} L${c.x + 5},${c.y - 12} Z`} fill="#2d2923" />
                    
                    <text x={c.x} y={c.y - 30} textAnchor="middle" fill="#d1d5db" fontSize="9">
                      {c.date}
                    </text>
                    <text x={c.x} y={c.y - 18} textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">
                      ${c.price.toFixed(2)}
                    </text>
                  </g>
               </g>
             );
          })}

          {/* Axes Lines */}
          <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="#2d2923" strokeWidth="1" />
          <line x1={padding} y1={padding} x2={padding} y2={height - padding} stroke="#2d2923" strokeWidth="1" />

          {/* Y Axis Labels (Price) */}
          <text x={padding - 10} y={height - padding} textAnchor="end" fontSize="10" fill="#5a5246">{minPrice.toFixed(2)}</text>
          <text x={padding - 10} y={padding + 10} textAnchor="end" fontSize="10" fill="#5a5246">{maxPrice.toFixed(2)}</text>
          
          {/* X Axis Labels (Date) - Show First, Middle, Last */}
          <text x={padding} y={height - 15} textAnchor="middle" fontSize="10" fill="#5a5246">{data[0].date}</text>
          <text x={width / 2} y={height - 15} textAnchor="middle" fontSize="10" fill="#5a5246">{data[Math.floor(data.length / 2)].date}</text>
          <text x={width - padding} y={height - 15} textAnchor="middle" fontSize="10" fill="#5a5246">{data[data.length - 1].date}</text>
        </svg>
      </div>
    </div>
  );
};

export const ProfileDisplay: React.FC<ProfileDisplayProps> = ({ data }) => {
  const [isCopied, setIsCopied] = useState(false);

  const handleCopy = () => {
    // Helper function for fallback mechanism
    const fallbackCopy = () => {
      try {
        const textArea = document.createElement("textarea");
        textArea.value = data.markdown;
        
        // Ensure element is not visible but part of DOM
        textArea.style.position = "fixed";
        textArea.style.left = "-9999px";
        textArea.style.top = "0";
        document.body.appendChild(textArea);
        
        textArea.focus();
        textArea.select();
        
        const successful = document.execCommand('copy');
        document.body.removeChild(textArea);
        
        if (successful) {
           setIsCopied(true);
           setTimeout(() => setIsCopied(false), 2000);
        } else {
           console.error("Fallback copy failed.");
           alert("Could not copy text automatically. Please select and copy manually.");
        }
      } catch (err) {
        console.error("Fallback error:", err);
        alert("Could not copy text automatically. Please select and copy manually.");
      }
    };

    // Try modern API first
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(data.markdown)
        .then(() => {
          setIsCopied(true);
          setTimeout(() => setIsCopied(false), 2000);
        })
        .catch((err) => {
          console.warn("Clipboard API failed, trying fallback...", err);
          fallbackCopy();
        });
    } else {
      fallbackCopy();
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    // Check if html2pdf is loaded
    // @ts-ignore
    if (typeof html2pdf === 'undefined') {
      alert("PDF Toolkit is still loading. Please try again in a few seconds.");
      return;
    }

    const element = document.getElementById('printable-content');
    if (!element) return;

    // Extract a filename from title
    const titleMatch = data.markdown.match(/^#\s+.+$/m);
    const titleRaw = titleMatch ? titleMatch[0].replace(/^#\s+|👤\s+|🏢\s+/g, '').trim() : 'Profile';
    // Sanitize filename
    const safeTitle = titleRaw.replace(/[^a-z0-9\s]/gi, '').replace(/\s+/g, '_');
    const filename = `Somali_Archive_${safeTitle}_${new Date().toISOString().split('T')[0]}.pdf`;

    const opt = {
      margin:       [10, 10, 10, 10],
      filename:     filename,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true, logging: false },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    // @ts-ignore
    html2pdf().set(opt).from(element).save();
  };

  const handleSave = () => {
    const SAVED_PROFILES_KEY = 'somali_archivist_saved_profiles';
    try {
      const existingData = localStorage.getItem(SAVED_PROFILES_KEY);
      const savedProfiles = existingData ? JSON.parse(existingData) : [];
      
      // Extract a title from the markdown (first h1) or use timestamp
      const titleMatch = data.markdown.match(/^#\s+.+$/m);
      const title = titleMatch ? titleMatch[0].replace(/^#\s+|👤\s+|🏢\s+/g, '').trim() : `Profile ${new Date().toLocaleDateString()}`;
      
      const newEntry = {
        id: Date.now(),
        title,
        markdown: data.markdown,
        sourceUrls: data.sourceUrls,
        stockHistory: data.stockHistory,
        savedAt: new Date().toISOString()
      };

      const updatedProfiles = [newEntry, ...savedProfiles];
      localStorage.setItem(SAVED_PROFILES_KEY, JSON.stringify(updatedProfiles));
      
      alert(`Profile "${title}" saved successfully to local storage!`);
    } catch (error) {
      console.error("Failed to save profile:", error);
      alert("Failed to save profile to local storage.");
    }
  };

  // Split content to separate the System Filing Data
  const { mainContent, filingData } = useMemo(() => {
    // Regex matches "### 5. METADATA" followed optionally by any text
    const separatorRegex = /### 5\. METADATA.*/;
    const match = data.markdown.match(separatorRegex);
    
    if (match && match.index !== undefined) {
       return {
         mainContent: data.markdown.substring(0, match.index),
         filingData: data.markdown.substring(match.index)
       };
    }
    
    return {
      mainContent: data.markdown,
      filingData: null
    };
  }, [data.markdown]);

  return (
    <div className="w-full max-w-3xl mx-auto bg-white shadow-2xl rounded-sm border border-brand-200 overflow-hidden print:shadow-none print:border-none relative mb-12">
      
      {/* Decorative Top Border */}
      <div className="h-2 w-full bg-brand-900"></div>

      {/* Toolbar */}
      <div className="bg-brand-50 px-6 py-3 flex justify-between items-center border-b border-brand-200 print:hidden">
        <span className="text-[10px] font-bold text-brand-500 uppercase tracking-[0.2em]">
          Official Record
        </span>
        <div className="flex space-x-2 flex-wrap gap-y-2 md:gap-y-0">
           {/* Save Button */}
          <button 
            onClick={handleSave}
            className="text-xs flex items-center gap-1 px-3 py-1.5 bg-white border border-brand-300 rounded hover:bg-brand-100 text-brand-800 transition-colors shadow-sm"
            title="Save to Local Storage"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
            Save
          </button>
          
           {/* PDF Button */}
           <button 
            onClick={handleDownloadPDF}
            className="text-xs flex items-center gap-1 px-3 py-1.5 bg-white border border-brand-300 rounded hover:bg-brand-100 text-brand-800 transition-colors shadow-sm"
            title="Download PDF"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
            PDF
          </button>

          {/* Copy Button */}
          <button 
            onClick={handleCopy}
            className={`text-xs flex items-center gap-1 px-3 py-1.5 border rounded transition-colors shadow-sm ${isCopied ? 'bg-green-50 border-green-300 text-green-700' : 'bg-white border-brand-300 hover:bg-brand-100 text-brand-800'}`}
          >
            {isCopied ? (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  Copied!
                </>
            ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                  Copy Text
                </>
            )}
          </button>

          {/* Print Button */}
          <button 
            onClick={handlePrint}
            className="text-xs flex items-center gap-1 px-3 py-1.5 bg-brand-900 text-white rounded hover:bg-brand-800 transition-colors shadow-sm"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
            Print
          </button>
        </div>
      </div>

      {/* Document Content - ID added for PDF generation */}
      <div id="printable-content" className="p-8 md:p-14 font-serif text-brand-900 leading-relaxed bg-white relative">
        
        {/* Visual Stamp/Watermark */}
        <div className="absolute top-8 right-8 pointer-events-none opacity-20 border-4 border-brand-900 p-2 transform rotate-12 hidden md:block">
           <div className="border border-brand-900 p-2 text-center">
             <div className="text-xl font-bold uppercase tracking-widest text-brand-900">CONFIDENTIAL</div>
             <div className="text-xs uppercase tracking-wide">Somali Archive</div>
           </div>
        </div>

        <article className="prose prose-slate max-w-none prose-headings:font-serif prose-headings:text-brand-900 prose-a:text-blue-700 prose-strong:text-brand-900 prose-li:marker:text-brand-500">
           <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h1: ({node, ...props}) => <h1 className="text-3xl md:text-4xl font-black border-b-4 border-brand-900 pb-4 mb-8 uppercase tracking-tight" {...props} />,
              h2: ({node, ...props}) => <h2 className="text-xl font-bold text-brand-800 mt-10 mb-6 uppercase tracking-wider border-l-4 border-brand-500 pl-4 bg-brand-50 py-2" {...props} />,
              h3: ({node, ...props}) => <h3 className="text-lg font-bold text-brand-900 mt-8 mb-3 border-b border-brand-200 pb-1 inline-block" {...props} />,
              h4: ({node, ...props}) => <h4 className="text-md font-bold text-brand-700 mt-6 mb-2" {...props} />,
              p: ({node, ...props}) => <p className="mb-4 text-base text-brand-800/90 leading-7" {...props} />,
              blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-brand-400 pl-6 py-2 italic bg-brand-50 text-brand-800 my-8 pr-4" {...props} />,
              ul: ({node, ...props}) => <ul className="list-disc pl-6 mb-6 space-y-2 marker:text-brand-400" {...props} />,
              li: ({node, ...props}) => <li className="pl-1" {...props} />,
              a: ({node, ...props}) => <a className="text-brand-700 underline decoration-brand-300 hover:decoration-brand-700 underline-offset-2 transition-all" target="_blank" rel="noopener noreferrer" {...props} />,
              hr: ({node, ...props}) => <hr className="border-brand-200 my-10" {...props} />,
              // Added table styles for the Infobox
              table: ({node, ...props}) => <table className="w-full text-left border-collapse border-2 border-brand-900 bg-white mb-10 text-sm" {...props} />,
              thead: ({node, ...props}) => <thead className="bg-brand-900 text-white" {...props} />,
              tr: ({node, ...props}) => <tr className="border-b border-brand-200 last:border-0 hover:bg-brand-50" {...props} />,
              th: ({node, ...props}) => <th className="py-3 px-4 uppercase font-bold tracking-wider border-r border-brand-700 last:border-0" {...props} />,
              td: ({node, ...props}) => <td className="py-3 px-4 border-r border-brand-200 last:border-0" {...props} />
            }}
           >
             {mainContent}
           </ReactMarkdown>
        </article>

        {/* Stock Data Chart */}
        {data.stockHistory && (
          <StockChart data={data.stockHistory} />
        )}

        {/* System Filing Data Section */}
        {filingData && (
          <div className="mt-12 mb-2 p-8 bg-brand-50 border-t-2 border-brand-900 relative overflow-hidden print:break-inside-avoid">
             <div className="absolute top-0 right-0 bg-brand-200 text-brand-900 text-[10px] font-bold px-2 py-1 uppercase tracking-widest">
               Metadata Registry
             </div>
             <div className="font-mono text-sm text-brand-800 leading-relaxed">
               <ReactMarkdown 
                 remarkPlugins={[remarkGfm]}
                 components={{
                   h3: ({node, ...props}) => <h3 className="text-xs font-bold text-brand-600 uppercase tracking-widest mb-4 flex items-center gap-2" {...props} />,
                   p: ({node, ...props}) => <p className="mb-2" {...props} />,
                   strong: ({node, ...props}) => <span className="text-brand-900 font-bold uppercase text-xs tracking-wide" {...props} />,
                   ul: ({node, ...props}) => <ul className="list-disc pl-4 mb-2 space-y-1" {...props} />,
                 }}
               >
                 {filingData}
               </ReactMarkdown>
             </div>
          </div>
        )}

        {/* Dynamic References Section */}
        {data.sourceUrls && data.sourceUrls.length > 0 && (
          <div className="mt-16 pt-8 border-t border-brand-300 print:break-inside-avoid">
            <h3 className="text-lg font-bold text-brand-900 mb-6 font-serif uppercase text-sm tracking-widest flex items-center gap-3">
              <span className="w-8 h-[1px] bg-brand-900"></span>
              Ilo Wareedyo (References)
              <span className="flex-grow h-[1px] bg-brand-200"></span>
            </h3>
            <div className="grid grid-cols-1 gap-3">
              {data.sourceUrls.map((source, index) => (
                 <a 
                   key={index}
                   href={source.uri}
                   target="_blank"
                   rel="noopener noreferrer"
                   className="flex flex-col p-4 bg-white border border-brand-200 hover:border-brand-500 hover:shadow-md transition-all group text-left relative overflow-hidden"
                 >
                   <div className="absolute top-0 left-0 w-1 h-full bg-brand-200 group-hover:bg-brand-600 transition-colors"></div>
                   <div className="pl-3">
                     <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-bold text-brand-600 uppercase tracking-wider bg-brand-50 px-1.5 py-0.5 rounded border border-brand-100">
                          {source.title}
                        </span>
                     </div>
                     {source.summary && (
                        <span className="text-sm font-medium text-brand-900 group-hover:text-blue-900 line-clamp-2 leading-snug mb-1.5" title={source.summary}>
                          {source.summary}
                        </span>
                     )}
                     <span className="text-[10px] text-brand-400 font-mono truncate opacity-70 group-hover:opacity-100">
                       {source.uri}
                     </span>
                   </div>
                 </a>
              ))}
            </div>
          </div>
        )}

        {/* Footer / Watermark */}
        <div className="mt-20 pt-6 border-t border-brand-100 flex justify-between items-end text-brand-400">
          <div className="text-[9px] uppercase tracking-[0.2em]">
            Generated by Somali Digital Archivist
          </div>
          <div className="flex gap-1 opacity-40">
            <div className="w-1 h-4 bg-brand-900"></div>
            <div className="w-1 h-4 bg-brand-900"></div>
            <div className="w-1 h-4 bg-brand-900"></div>
          </div>
        </div>
      </div>
    </div>
  );
};
