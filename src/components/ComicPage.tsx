import { useState, useEffect } from 'react';
import type { ComicPage as ComicPageType } from '../services/types';
import { generateVideo } from '../services/api';
import VideoModal from './VideoModal';
import ImageModal from './ImageModal';
import './ComicPage.css';

interface ComicPageProps {
  page: ComicPageType;
  onVideoGenerationStart?: (pageId: string) => void;
}

export default function ComicPage({ 
  page,
  onVideoGenerationStart,
}: ComicPageProps) {
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | undefined>(page.videoUrl);
  const [isBreakdownExpanded, setIsBreakdownExpanded] = useState(false);

  // Generate video in background if not already generated
  useEffect(() => {
    if (!videoUrl && !isGeneratingVideo && !page.isVideoGenerating) {
      setIsGeneratingVideo(true);
      if (onVideoGenerationStart) {
        onVideoGenerationStart(page.id);
      }
      
      generateVideo(page.sceneDescription, page.pageNumber)
        .then((url) => {
          setVideoUrl(url);
          setIsGeneratingVideo(false);
        })
        .catch((err) => {
          console.error('Error generating video:', err);
          setIsGeneratingVideo(false);
        });
    }
  }, [videoUrl, isGeneratingVideo, page, onVideoGenerationStart]);

  const isLoading = isGeneratingVideo || page.isVideoGenerating;

  return (
    <>
      <div className="comic-page">
        <div className="comic-page-header">
          <h3>Page {page.pageNumber}</h3>
          <p className="scene-description">{page.sceneDescription}</p>
        </div>
        <div className="comic-page-image-container">
          {page.pageImageUrl ? (
            <img
              src={page.pageImageUrl}
              alt={`Page ${page.pageNumber} - ${page.sceneDescription}`}
              className="page-image clickable"
              loading="lazy"
              onClick={() => setIsImageModalOpen(true)}
              title="Click to expand"
            />
          ) : (
            <div className="page-image-placeholder">
              Loading image...
            </div>
          )}
        </div>
        <div className="breakdown-section">
          <button
            className="breakdown-toggle"
            onClick={() => setIsBreakdownExpanded(!isBreakdownExpanded)}
            aria-expanded={isBreakdownExpanded}
          >
            <span className="breakdown-toggle-icon">
              {isBreakdownExpanded ? '▼' : '▶'}
            </span>
            <span>Scene Breakdown ({page.panels.length} panels)</span>
          </button>
          <div className={`comic-panels ${isBreakdownExpanded ? 'expanded' : ''}`}>
            {page.panels.map((panel) => (
              <div key={panel.id} className="comic-panel-text">
                <p className="panel-description">{panel.description}</p>
              </div>
            ))}
          </div>
        </div>
        <button
          className={`play-video-button ${isLoading ? 'loading' : ''}`}
          onClick={() => {
            if (videoUrl && !isLoading) {
              setIsVideoModalOpen(true);
            }
          }}
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <span className="spinner-small"></span>
              Generating Video...
            </>
          ) : videoUrl ? (
            '▶ Play Video'
          ) : (
            '▶ Generate Video'
          )}
        </button>
      </div>
      {videoUrl && (
        <VideoModal
          videoUrl={videoUrl}
          isOpen={isVideoModalOpen}
          onClose={() => setIsVideoModalOpen(false)}
        />
      )}
      {page.pageImageUrl && (
        <ImageModal
          imageUrl={page.pageImageUrl}
          alt={`Page ${page.pageNumber} - ${page.sceneDescription}`}
          isOpen={isImageModalOpen}
          onClose={() => setIsImageModalOpen(false)}
        />
      )}
    </>
  );
}

