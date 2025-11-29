import { useState } from 'react';
import LandingPage from './pages/LandingPage';
import ComicViewer from './pages/ComicViewer';
import LoadingSpinner from './components/LoadingSpinner';
import {
  generateStory,
  generateAllImages,
  generateAllVideos,
} from './services/api';
import type { Story, GenerationProgress } from './services/types';
import './App.css';

type AppState = 'landing' | 'generating' | 'viewing' | 'error';

function App() {
  const [appState, setAppState] = useState<AppState>('landing');
  const [story, setStory] = useState<Story | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<GenerationProgress>({
    stage: 'story',
    totalPages: 4,
    message: 'Initializing...',
  });

  const handleGenerate = async (prompt: string) => {
    setAppState('generating');
    setError(null);
    setProgress({
      stage: 'story',
      totalPages: 4,
      message: 'Generating story structure...',
    });

    try {
      // Step 1: Generate story structure
      const generatedStory = await generateStory(prompt);
      setStory(generatedStory);
      setProgress({
        stage: 'images',
        currentPage: 1,
        totalPages: 4,
        message: 'Generating images for panels...',
      });

      // Step 2: Generate images for all pages (one image per page)
      const storyWithImages = await generateAllImages(generatedStory.pages);
      setStory({ ...generatedStory, pages: storyWithImages });
      
      setAppState('viewing');

      // Step 3: Generate videos in background (async, no blocking)
      generateAllVideos(storyWithImages).then((storyWithVideos) => {
        setStory((prevStory) => {
          if (!prevStory) return prevStory;
          return {
            ...prevStory,
            pages: prevStory.pages.map((page, index) => ({
              ...page,
              videoUrl: storyWithVideos[index]?.videoUrl,
              isVideoGenerating: false,
            })),
          };
        });
      }).catch((err) => {
        console.error('Error generating videos in background:', err);
        // Update pages to mark video generation as failed
        setStory((prevStory) => {
          if (!prevStory) return prevStory;
          return {
            ...prevStory,
            pages: prevStory.pages.map((page) => ({
              ...page,
              isVideoGenerating: false,
            })),
          };
        });
      });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'An unknown error occurred';
      setError(errorMessage);
      setAppState('error');
      console.error('Generation error:', err);
    }
  };

  const handleReset = () => {
    setAppState('landing');
    setStory(null);
    setError(null);
    setProgress({
      stage: 'story',
      totalPages: 4,
      message: 'Initializing...',
    });
  };

  if (appState === 'landing') {
    return (
      <LandingPage
        onSubmit={handleGenerate}
        isGenerating={false}
      />
    );
  }

  if (appState === 'generating') {
    return (
      <div className="app-generating">
        <LoadingSpinner message={progress.message} />
        {progress.stage === 'images' && progress.currentPage && (
          <p className="progress-text">
            Page {progress.currentPage} of {progress.totalPages}
          </p>
        )}
        {progress.stage === 'videos' && progress.currentPage && (
          <p className="progress-text">
            Generating video {progress.currentPage} of {progress.totalPages}
          </p>
        )}
      </div>
    );
  }

  if (appState === 'error') {
    return (
      <div className="app-error">
        <div className="error-content">
          <h2>Error</h2>
          <p>{error || 'Something went wrong'}</p>
          <button onClick={handleReset} className="retry-button">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (appState === 'viewing' && story) {
    return (
      <div className="app-viewing">
        <button onClick={handleReset} className="reset-button">
          Create New Story
        </button>
        <ComicViewer 
          story={story} 
          onVideoGenerationStart={(pageId) => {
            setStory((prevStory) => {
              if (!prevStory) return prevStory;
              return {
                ...prevStory,
                pages: prevStory.pages.map((page) =>
                  page.id === pageId
                    ? { ...page, isVideoGenerating: true }
                    : page
                ),
              };
            });
          }}
        />
      </div>
    );
  }

  return null;
}

export default App;
