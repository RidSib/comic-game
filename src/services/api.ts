import { GoogleGenerativeAI } from '@google/generative-ai';
import type { Story, ComicPage } from './types';

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const NANO_BANANA_API_KEY = import.meta.env.VITE_NANO_BANANA_API_KEY;
const VEO_API_KEY = import.meta.env.VITE_VEO_API_KEY;

if (!GEMINI_API_KEY) {
  console.warn('VITE_GEMINI_API_KEY is not set');
}

const genAI = GEMINI_API_KEY
  ? new GoogleGenerativeAI(GEMINI_API_KEY)
  : null;

export async function generateStory(
  prompt: string
): Promise<Story> {
  if (!genAI) {
    throw new Error('Gemini API key not configured');
  }

  // Try Gemini 3 Pro models first, then fallback to others
  const modelNames = [
    'gemini-3-pro',
    'gemini-3-pro-preview',
    'gemini-3.0-pro',
    'gemini-pro',
    'gemini-1.5-flash',
  ];

  const storyPrompt = `Create a comic story based on this prompt: "${prompt}"

Generate a story with exactly 4 pages. Each page should represent a 
distinct scene. For each page, provide:
1. A scene description (2-3 sentences)
2. Between 3-7 panel descriptions for that scene

Format your response as JSON with this structure:
{
  "title": "Story Title",
  "summary": "Brief story summary",
  "pages": [
    {
      "pageNumber": 1,
      "sceneDescription": "Description of scene 1",
      "panels": [
        {"description": "Panel 1 description"},
        {"description": "Panel 2 description"},
        ...
      ]
    },
    ...
  ]
}

Make sure each page has between 3-7 panels. Return ONLY valid JSON.`;

  let lastError: Error | null = null;

  // Try each model until one works
  for (const modelName of modelNames) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(storyPrompt);
      const response = await result.response;
      const text = response.text();

      // Extract JSON from response (handle markdown code blocks)
      let jsonText = text.trim();
      if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```(?:json)?\n?/g, '')
          .replace(/\n?```$/g, '');
      }

      const storyData = JSON.parse(jsonText);

      // Transform to our Story type
      const story: Story = {
        title: storyData.title || 'Generated Story',
        summary: storyData.summary || '',
        pages: storyData.pages.map((page: any, index: number) => ({
          id: `page-${index + 1}`,
          pageNumber: page.pageNumber || index + 1,
          sceneDescription: page.sceneDescription || '',
          panels: page.panels.map((panel: any, pIndex: number) => ({
            id: `page-${index + 1}-panel-${pIndex + 1}`,
            description: panel.description || '',
            imageUrl: '', // Not used anymore, kept for compatibility
          })),
        })),
      };

      return story;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      console.warn(`Failed to use model ${modelName}, trying next...`, error);
      // Continue to next model
    }
  }

  // If all models failed, throw the last error
  throw new Error(
    `Failed to generate story with any available model. Last error: ${
      lastError?.message || 'Unknown error'
    }`
  );
}

export async function generateImage(
  description: string
): Promise<string> {
  // Use Gemini API key for image generation (Nano Banana Pro is integrated)
  // Images are returned as data URLs (base64) or temporary URLs from the API
  // They are NOT saved to disk - stored only in browser memory/state
  const apiKey = GEMINI_API_KEY || NANO_BANANA_API_KEY;
  
  if (!apiKey || !genAI) {
    throw new Error('API key not configured for image generation');
  }

  console.log('Generating image for:', description.substring(0, 50) + '...');

  try {
    // Try Gemini 3 Pro Image model first
    const imageModelNames = [
      'gemini-3-pro-image-preview',
      'gemini-2.5-flash-image',
      'gemini-2.0-flash-exp',
    ];

    let lastError: Error | null = null;

    for (const modelName of imageModelNames) {
      try {
        const model = genAI.getGenerativeModel({ 
          model: modelName,
          generationConfig: {
            // @ts-ignore - imageConfig may not be in types yet
            imageConfig: {
              aspectRatio: '16:9',
              imageSize: '2K',
            },
          },
        });
        
        // Generate image using the model
        const prompt = `Generate a comic book style image: ${description}`;
        const result = await model.generateContent(prompt);
        const response = await result.response;
        
        // Check if response contains image data
        const parts = response.candidates?.[0]?.content?.parts;
        if (parts && parts.length > 0) {
          // Look for image in response
          for (const part of parts) {
            if (part.inlineData) {
              // Return data URL for inline image
              return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
            }
          }
        }

        // If no inline image, try to get image URL from text response
        const text = response.text();
        // Check if response contains a URL
        const urlMatch = text.match(/https?:\/\/[^\s]+\.(jpg|jpeg|png|gif|webp)/i);
        if (urlMatch) {
          return urlMatch[0];
        }
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        console.warn(`Failed to use image model ${modelName}, trying next...`);
        continue;
      }
    }

    // Fallback: Try using REST API directly for Imagen
    try {
      const imagenResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-001:generateImages?key=${apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            prompt: `Comic book style illustration: ${description}`,
            number_of_images: 1,
            aspect_ratio: '16:9',
          }),
        }
      );

      if (imagenResponse.ok) {
        const imagenData = await imagenResponse.json();
        if (imagenData.generatedImages?.[0]?.imageUrl) {
          return imagenData.generatedImages[0].imageUrl;
        }
        if (imagenData.generatedImages?.[0]?.base64) {
          return `data:image/png;base64,${imagenData.generatedImages[0].base64}`;
        }
      }
    } catch (imagenError) {
      console.warn('Imagen API fallback failed:', imagenError);
    }

    // If all methods fail, throw error
    throw new Error(
      `Image generation failed. Last error: ${lastError?.message || 'Unknown error'}`
    );
  } catch (error) {
    console.error('Error generating image:', error);
    throw new Error(
      `Failed to generate image: ${error instanceof Error 
        ? error.message 
        : 'Unknown error'}`
    );
  }
}

export async function generateVideo(
  sceneDescription: string,
  _pageNumber: number
): Promise<string> {
  // Videos are returned as data URLs (base64) or temporary URLs from the API
  // They are NOT saved to disk - stored only in browser memory/state
  // Try using Gemini API key first, then Veo-specific key
  const apiKey = VEO_API_KEY || GEMINI_API_KEY;
  
  console.log('Generating video for:', sceneDescription.substring(0, 50) + '...');

  if (!apiKey) {
    throw new Error('Video generation API key not configured');
  }

  try {
    // Try Veo 3 via Gemini API
    // Veo 3 uses async operations - start generation and poll for completion
    
    // Option 1: Try Veo 3.0 via Generative AI API
    try {
      const veoResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/veo-3.0-generate-preview:generateVideos?key=${apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            prompt: `Comic scene: ${sceneDescription}`,
            negativePrompt: 'low quality, blurry, distorted',
          }),
        }
      );

      if (veoResponse.ok) {
        const veoData = await veoResponse.json();
        
        // Check if it's an operation (async)
        if (veoData.name) {
          // Poll for completion
          let operation = veoData;
          let attempts = 0;
          const maxAttempts = 30; // 10 minutes max (20s * 30)
          
          while (!operation.done && attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 20000)); // Wait 20s
            
            const statusResponse = await fetch(
              `https://generativelanguage.googleapis.com/v1/${operation.name}?key=${apiKey}`
            );
            
            if (statusResponse.ok) {
              operation = await statusResponse.json();
              
              if (operation.done && operation.response) {
                const result = operation.response;
                if (result.generatedVideos?.[0]?.video?.uri) {
                  return result.generatedVideos[0].video.uri;
                }
                if (result.generatedVideos?.[0]?.video?.data) {
                  return `data:video/mp4;base64,${result.generatedVideos[0].video.data}`;
                }
              }
            }
            attempts++;
          }
          
          if (operation.done && operation.response) {
            const result = operation.response;
            if (result.generatedVideos?.[0]?.video?.uri) {
              return result.generatedVideos[0].video.uri;
            }
            if (result.generatedVideos?.[0]?.video?.data) {
              return `data:video/mp4;base64,${result.generatedVideos[0].video.data}`;
            }
          }
        } else if (veoData.generatedVideos?.[0]?.video?.uri) {
          // Direct response
          return veoData.generatedVideos[0].video.uri;
        } else if (veoData.generatedVideos?.[0]?.video?.data) {
          return `data:video/mp4;base64,${veoData.generatedVideos[0].video.data}`;
        }
      } else {
        const errorText = await veoResponse.text();
        console.error('Veo 3 API error:', veoResponse.status, errorText);
      }
    } catch (veoError) {
      console.warn('Veo 3 API failed:', veoError);
    }

    // Option 2: Try using Gemini API SDK with Veo model
    if (genAI) {
      try {
        // Note: The SDK might not directly support Veo, but try anyway
        const model = genAI.getGenerativeModel({ 
          model: 'veo-3.0-generate-preview',
        });
        
        const prompt = `Generate a video for this comic scene: ${sceneDescription}`;
        const result = await model.generateContent(prompt);
        const response = await result.response;
        
        // Check for video in response
        const parts = response.candidates?.[0]?.content?.parts;
        if (parts && parts.length > 0) {
          for (const part of parts) {
            if (part.inlineData && part.inlineData.mimeType?.startsWith('video/')) {
              return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
            }
          }
        }

        // Check text response for video URL or operation name
        const text = response.text();
        const videoUrlMatch = text.match(/https?:\/\/[^\s]+\.(mp4|webm|mov)/i);
        if (videoUrlMatch) {
          return videoUrlMatch[0];
        }
        
        // Check for operation name in response
        const operationMatch = text.match(/operations\/[^\s]+/i);
        if (operationMatch) {
          // Poll the operation
          const operationName = operationMatch[0];
          let attempts = 0;
          const maxAttempts = 30;
          
          while (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 20000));
            
            const statusResponse = await fetch(
              `https://generativelanguage.googleapis.com/v1/${operationName}?key=${apiKey}`
            );
            
            if (statusResponse.ok) {
              const operation = await statusResponse.json();
              if (operation.done && operation.response?.generatedVideos?.[0]?.video?.uri) {
                return operation.response.generatedVideos[0].video.uri;
              }
            }
            attempts++;
          }
        }
      } catch (geminiError) {
        console.warn('Gemini SDK Veo generation failed:', geminiError);
      }
    }

    // If all methods fail, throw descriptive error
    throw new Error(
      'Video generation failed: No working API endpoint found. ' +
      'Please check that Veo 3 API is available and properly configured. ' +
      'Make sure your API key has access to Veo 3.'
    );
  } catch (error) {
    console.error('Error generating video:', error);
    throw new Error(
      `Failed to generate video: ${error instanceof Error 
        ? error.message 
        : 'Unknown error'}`
    );
  }
}

export async function generateAllImages(
  pages: ComicPage[]
): Promise<ComicPage[]> {
  const updatedPages = await Promise.all(
    pages.map(async (page) => {
      if (!page.pageImageUrl) {
        // Combine all panel descriptions for the page
        const combinedDescription = page.panels
          .map((panel, index) => `Panel ${index + 1}: ${panel.description}`)
          .join('. ');
        
        const fullPrompt = `${page.sceneDescription}. ${combinedDescription}`;
        const pageImageUrl = await generateImage(fullPrompt);
        return { ...page, pageImageUrl };
      }
      return page;
    })
  );
  return updatedPages;
}

export async function generateAllVideos(
  pages: ComicPage[]
): Promise<ComicPage[]> {
  const updatedPages = await Promise.all(
    pages.map(async (page) => {
      if (!page.videoUrl) {
        const videoUrl = await generateVideo(
          page.sceneDescription,
          page.pageNumber
        );
        return { ...page, videoUrl };
      }
      return page;
    })
  );
  return updatedPages;
}

