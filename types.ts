export interface SearchResult {
  markdown: string;
  sourceUrls: { title: string; uri: string; summary?: string }[];
  stockHistory?: { date: string; price: number }[];
}

export enum LoadingState {
  IDLE = 'IDLE',
  SEARCHING = 'SEARCHING',
  GENERATING = 'GENERATING',
  COMPLETE = 'COMPLETE',
  ERROR = 'ERROR',
}