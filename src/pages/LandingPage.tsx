import { useState } from 'react';
import type { FormEvent } from 'react';
import './LandingPage.css';

interface LandingPageProps {
  onSubmit: (prompt: string) => void;
  isGenerating: boolean;
}

const RANDOM_PROMPTS = [
  'A brave knight embarks on a quest to save a magical kingdom from an ancient dragon',
  'A young scientist discovers a portal to a parallel universe in their laboratory',
  'A group of friends finds a mysterious map leading to hidden treasure on a deserted island',
  'A robot gains consciousness and questions its purpose in a futuristic city',
  'A time traveler accidentally changes a crucial moment in history',
  'A magical school where students learn to control the elements',
  'A detective solves a mystery involving supernatural creatures in Victorian London',
  'An astronaut crash-lands on an alien planet and must find a way home',
  'A superhero loses their powers and must find a new way to save the city',
  'A group of animals form a secret society to protect their forest from developers',
];

export default function LandingPage({
  onSubmit,
  isGenerating,
}: LandingPageProps) {
  const [prompt, setPrompt] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (prompt.trim() && !isGenerating) {
      onSubmit(prompt.trim());
    }
  };

  const handleRandomize = () => {
    const randomPrompt = RANDOM_PROMPTS[
      Math.floor(Math.random() * RANDOM_PROMPTS.length)
    ];
    setPrompt(randomPrompt);
  };

  return (
    <div className="landing-page">
      <div className="landing-content">
        <h1 className="landing-title">Comic Story Generator</h1>
        <p className="landing-subtitle">
          Enter a prompt and watch as AI creates a 4-page comic story
          with images and videos
        </p>
        <form onSubmit={handleSubmit} className="prompt-form">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Enter your story prompt here... 
Example: A brave knight embarks on a quest to save a magical kingdom from an ancient dragon"
            className="prompt-input"
            rows={5}
            disabled={isGenerating}
            required
          />
          <div className="button-group">
            <button
              type="button"
              className="randomize-button"
              onClick={handleRandomize}
              disabled={isGenerating}
            >
              🎲 Randomize
            </button>
            <button
              type="submit"
              className="submit-button"
              disabled={isGenerating || !prompt.trim()}
            >
              {isGenerating ? 'Generating...' : 'Generate Comic'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

