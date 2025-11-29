export interface Panel {
  id: string;
  description: string;
  imageUrl: string;
}

export interface ComicPage {
  id: string;
  pageNumber: number;
  sceneDescription: string;
  panels: Panel[];
  pageImageUrl?: string;
  videoUrl?: string;
  isVideoGenerating?: boolean;
}

export interface Story {
  title: string;
  summary: string;
  pages: ComicPage[];
}

export interface GenerationProgress {
  stage: 'story' | 'images' | 'videos' | 'complete';
  currentPage?: number;
  totalPages: number;
  message: string;
}

