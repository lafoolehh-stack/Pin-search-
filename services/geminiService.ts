
import { GoogleGenAI } from "@google/genai";
import { BIOGRAPHER_SYSTEM_INSTRUCTION } from '../constants';
import { SearchResult } from '../types';

export const generateBiography = async (query: string): Promise<SearchResult> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  let attempt = 0;
  // Increased retries to handle transient Rpc/XHR errors and Rate Limits
  const maxRetries = 3;
  let lastError: any;

  while (attempt <= maxRetries) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Generate a detailed profile for: ${query}`,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction: BIOGRAPHER_SYSTEM_INSTRUCTION,
        },
      });

      let markdownText = response.text || "No content generated.";
      let stockHistory: { date: string; price: number }[] | undefined;

      // Extract JSON Stock Data if present
      const jsonBlockRegex = /```json\s*(\[\s*\{[\s\S]*?\}\s*\])\s*```/;
      const match = markdownText.match(jsonBlockRegex);
      
      if (match && match[1]) {
        try {
          const parsedData = JSON.parse(match[1]);
          if (Array.isArray(parsedData) && parsedData.length > 0 && parsedData[0].price) {
              stockHistory = parsedData;
              // Remove the JSON block from the markdown so it doesn't render as text
              markdownText = markdownText.replace(match[0], '').trim();
          }
        } catch (e) {
          console.warn("Failed to parse stock history JSON", e);
        }
      }
      
      // 1. Initialize Source Map from Grounding Metadata
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sourcesMap = new Map<string, { title: string; uri: string; summary?: string }>();

      groundingChunks.forEach((chunk: any) => {
        if (chunk.web?.uri) {
          // We prioritize the snippet provided by Google Search as it comes directly from the page content
          let snippet = chunk.web.snippet;
          
          // Basic cleanup of the snippet if it exists
          if (snippet) {
             // Remove date prefixes like "Oct 25, 2023 ... " or "25 Oct 2023 ... "
             snippet = snippet.replace(/^([A-Za-z]{3}\s\d{1,2},?\s\d{4}|^\d{1,2}\s[A-Za-z]{3,}\s\d{4})\s?(\.\.\.)?\s?/, '');
             // Remove relative time prefixes like "2 days ago ... "
             snippet = snippet.replace(/^\d+\s(days?|hours?|mins?)\sago\s?(\.\.\.)?\s?/, '');
             // Remove ellipses at the start
             snippet = snippet.replace(/^\.\.\.\s?/, '');
          }

          sourcesMap.set(chunk.web.uri, {
            title: chunk.web.title || "Source",
            uri: chunk.web.uri,
            summary: snippet || undefined
          });
        }
      });

      // 2. Contextual Enhancement: Parse Generated Markdown
      const lines = markdownText.split('\n');
      let inReferencesSection = false;

      for (const line of lines) {
        if (line.includes('7. TIXRAACYADA') || line.includes('References') || line.includes('Ilo Wareedyo')) {
          inReferencesSection = true;
          continue;
        }

        if (inReferencesSection && line.trim().length > 0) {
          for (const [uri, source] of sourcesMap.entries()) {
            if (line.includes(uri)) {
               if (source.summary && source.summary.length > 40) continue;

               let textWithoutUrl = line.split(uri).join('').replace(/\(http[^\)]+\)/g, '').replace(/\[http[^\]]+\]/g, '');
               textWithoutUrl = textWithoutUrl.replace(/^[\*\-]\s*/, '').replace(/[\[\]\(\)]/g, '').trim();

               const parts = textWithoutUrl.split(/[:\-]\s+/); 

               if (parts.length >= 2) {
                  const potentialSummary = parts.slice(1).join(': ').trim().replace(/\*\*/g, '');
                  if (potentialSummary.length > 15) {
                      source.summary = potentialSummary; 
                  }
               } else if (textWithoutUrl.length > 25 && !textWithoutUrl.toLowerCase().includes(source.title.toLowerCase())) {
                  source.summary = textWithoutUrl.replace(/\*\*/g, '');
               }
            }
          }
        }
      }

      // 3. Fallback Logic
      for (const source of sourcesMap.values()) {
        if (!source.summary || source.summary.length < 10) {
          const separators = [' - ', ' | ', ' : ', ' — '];
          let foundSeparator = false;

          for (const sep of separators) {
              if (source.title.includes(sep)) {
                  const parts = source.title.split(sep);
                  source.summary = parts.reduce((a, b) => a.length > b.length ? a : b);
                  foundSeparator = true;
                  break;
              }
          }
          
          if (!foundSeparator) {
             if (source.title.length > 25) {
               source.summary = source.title;
             } else {
               source.summary = "View source for details";
             }
          }
        }
      }

      return {
        markdown: markdownText,
        sourceUrls: Array.from(sourcesMap.values()),
        stockHistory
      };

    } catch (error: any) {
      console.warn(`Attempt ${attempt + 1} failed:`, error.message || error);
      lastError = error;
      
      // Robust error parsing for both Error objects and JSON error responses
      const errorString = error.message || error.toString();
      const errorCode = error.status || error.error?.code || error.code;
      const errorStatus = error.status || error.error?.status;

      const isRateLimit = 
        errorCode === 429 || 
        errorCode === 'RESOURCE_EXHAUSTED' || 
        errorStatus === 'RESOURCE_EXHAUSTED' || 
        errorString.includes('429') || 
        errorString.includes('RESOURCE_EXHAUSTED');

      const isRetryable = 
        isRateLimit ||
        errorString.includes('500') || 
        errorString.includes('503') || 
        errorString.includes('xhr error') ||
        errorString.includes('fetch failed') ||
        errorString.includes('Rpc failed');

      if (!isRetryable) {
        throw error;
      }

      attempt++;
      if (attempt <= maxRetries) {
        // Smart exponential backoff
        // If it's a rate limit (429), wait significantly longer (4s, 8s, 16s) to allow quota to refill
        // If it's a network glitch, wait a standard backoff (2s, 4s, 8s)
        const baseDelay = isRateLimit ? 4000 : 2000;
        const delay = baseDelay * Math.pow(2, attempt - 1);
        
        console.log(`Waiting ${delay}ms before retry...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  // Use warn instead of error to avoid cluttering console with red text when handled by UI
  console.warn("Gemini API Request failed after retries:", lastError.message);
  throw lastError;
};
