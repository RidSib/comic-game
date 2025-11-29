import type { Story } from '../services/types';
import ComicPage from '../components/ComicPage';
import './ComicViewer.css';

interface ComicViewerProps {
  story: Story;
  onVideoGenerationStart?: (pageId: string) => void;
}

export default function ComicViewer({ 
  story,
  onVideoGenerationStart,
}: ComicViewerProps) {
  return (
    <div className="comic-viewer">
      <div className="comic-header">
        <h1 className="comic-title">{story.title}</h1>
        {story.summary && (
          <p className="comic-summary">{story.summary}</p>
        )}
      </div>
      <div className="comic-pages-grid">
        {story.pages.map((page) => (
          <ComicPage 
            key={page.id} 
            page={page}
            onVideoGenerationStart={onVideoGenerationStart}
          />
        ))}
      </div>
    </div>
  );
}

