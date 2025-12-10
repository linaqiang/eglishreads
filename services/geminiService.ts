import { GoogleGenAI, Type, Schema, Modality } from "@google/genai";
import { Article, ArticleContent, Category, WordDefinition } from "../types";

// Initialize Gemini Client
// const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// 找到这行：
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY }); 

// 替换为：
const ai = new GoogleGenAI({ 
    apiKey: 'FAKE_KEY', // 绕过浏览器密钥检查
    // 强制请求走 Pages Worker 代理
    baseUrl: window.location.origin + '/api/gemini' 
});

const MODEL_NAME = "gemini-2.5-flash";
const TTS_MODEL_NAME = "gemini-2.5-flash-preview-tts";

// --- Schemas ---

const topicSchema: Schema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING },
      summary: { type: Type.STRING },
      category: { type: Type.STRING },
      coverKeyword: { type: Type.STRING, description: "A single English keyword for searching a relevant image on Unsplash/Picsum" },
      difficulty: { type: Type.STRING },
    },
    required: ["title", "summary", "category", "coverKeyword", "difficulty"],
  }
};

const contentSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    segments: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          english: { type: Type.STRING, description: "The English paragraph text. Wrap important vocabulary words in double asterisks like **word**." },
          chinese: { type: Type.STRING, description: "Chinese translation of the paragraph." },
        },
        required: ["english", "chinese"],
      },
    },
    vocabulary: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING },
          pronunciation: { type: Type.STRING, description: "IPA format" },
          meaning: { type: Type.STRING, description: "Chinese meaning" },
          example: { type: Type.STRING, description: "A simple English example sentence" },
        },
        required: ["word", "pronunciation", "meaning", "example"],
      },
    },
    grammar: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          sentence: { type: Type.STRING, description: "The sentence from the text containing the grammar point" },
          translation: { type: Type.STRING, description: "Chinese translation of the sentence" },
          coreReason: { type: Type.STRING, description: "A concise summary of the grammatical rule (核心原因)" },
          analysisPoints: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING },
            description: "List of detailed explanations explaining the structure and logic (关键语法解析)" 
          },
          examples: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sentence: { type: Type.STRING },
                label: { type: Type.STRING, enum: ["Correct", "Incorrect", "Variation"], description: "Use 'Correct' for valid usage, 'Incorrect' for common mistakes, 'Variation' for other forms." },
                explanation: { type: Type.STRING, description: "Short comment on why it is correct/incorrect" }
              },
              required: ["sentence", "label"]
            },
            description: "Comparative examples (Correct vs Incorrect)"
          }
        },
        required: ["sentence", "translation", "coreReason", "analysisPoints", "examples"],
      },
    },
    quiz: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            minItems: 4,
            maxItems: 4
          },
          correctAnswerIndex: { type: Type.INTEGER, description: "0-3" },
          explanation: { type: Type.STRING, description: "Why the answer is correct" },
        },
        required: ["question", "options", "correctAnswerIndex", "explanation"],
      },
    },
  },
  required: ["segments", "vocabulary", "grammar", "quiz"],
};

const definitionSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    word: { type: Type.STRING },
    pronunciation: { type: Type.STRING },
    meaning: { type: Type.STRING },
    type: { type: Type.STRING },
  },
  required: ["word", "pronunciation", "meaning", "type"],
};

// --- API Functions ---

export const generateDailyTopics = async (count: number = 3): Promise<Omit<Article, 'id' | 'date' | 'isToday'>[]> => {
  const prompt = `
    Generate ${count} distinct English reading article ideas for an English learner.
    Target Level: IELTS 6.0 / CET-6.
    Length target for final article: 10 minutes reading.
    Topics should be varied, chosen from: Family, Work, Sports, Food, Travel, Culture, Psychology.
    Return a valid JSON array.
  `;

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: topicSchema,
      },
    });
    
    const text = response.text;
    if (!text) throw new Error("No response from Gemini");
    
    return JSON.parse(text);
  } catch (error) {
    console.error("Error generating topics:", error);
    // Fallback data
    return [
      {
        title: "The Art of Slow Living",
        summary: "Exploring how modern families are embracing slower paces of life to improve mental health.",
        category: Category.CULTURE,
        coverKeyword: "coffee",
        difficulty: "IELTS 6.0"
      },
      {
        title: "Remote Work Revolution",
        summary: "How working from home has changed our daily communication and productivity patterns.",
        category: Category.WORK,
        coverKeyword: "laptop",
        difficulty: "CET-6"
      },
      {
        title: "Marathon Mindset",
        summary: "What amateur runners can teach us about perseverance and goal setting in daily life.",
        category: Category.SPORTS,
        coverKeyword: "running",
        difficulty: "IELTS 6.0"
      }
    ];
  }
};

export const generateArticleContent = async (title: string, category: string): Promise<ArticleContent> => {
  const prompt = `
    Write a complete English learning article.
    Title: "${title}"
    Category: "${category}"
    Level: IELTS 6.0 / CET-6.
    
    Instructions:
    1. Write about 400-600 words.
    2. Split the text into logical segments of about 60-100 words each.
    3. IMPORTANT: In the 'english' text, wrap difficult or key vocabulary words in double asterisks, e.g., "The **weather** was nice."
    4. Provide a Chinese translation for each segment.
    5. Select 5-8 key vocabulary words from the text for the vocabulary list.
    6. Select 2-3 sentences that contain important grammar points.
       For each grammar point, provide:
       - 'coreReason': A concise summary of the rule (in Chinese).
       - 'analysisPoints': A list of bullet points explaining the structure/logic (in Chinese).
       - 'examples': Provide at least one 'Correct' and one 'Incorrect' (common mistake) sentence to illustrate the point.
    7. Create 3 multiple-choice reading comprehension questions.
  `;

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: contentSchema,
      },
    });

    const text = response.text;
    if (!text) throw new Error("No content generated");
    
    return JSON.parse(text);
  } catch (error) {
    console.error("Error generating content:", error);
    throw error;
  }
};

export const generateTextToSpeech = async (text: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: TTS_MODEL_NAME,
      contents: { parts: [{ text: text }] },
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const pcmBase64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!pcmBase64) throw new Error("No audio generated");
    
    // The model returns raw PCM (24kHz, 1 channel, 16-bit usually).
    // We must add a WAV header for the <audio> tag to play it via data URI.
    
    // 1. Decode Base64 to raw bytes
    const binaryString = atob(pcmBase64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    // 2. Add WAV Header
    const wavBytes = addWavHeader(bytes, 24000, 1, 16);

    // 3. Convert back to Base64 (using Blob/FileReader is efficient for large strings)
    const blob = new Blob([wavBytes], { type: 'audio/wav' });
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const result = reader.result as string;
            // result is "data:audio/wav;base64,....."
            // We strip the prefix to match the expected return type (raw base64 string) 
            // although the component adds its own prefix.
            const base64 = result.split(',')[1];
            resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });

  } catch (error) {
    console.error("TTS generation failed", error);
    throw error;
  }
};

export const lookupWord = async (word: string, contextSentence: string): Promise<WordDefinition> => {
  const prompt = `
    Explain the English word "${word}" based on its context: "${contextSentence}".
    Provide simple Chinese meaning, pronunciation (IPA), and part of speech.
  `;
  
  try {
     const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: definitionSchema,
      },
    });
    const text = response.text;
    if (!text) throw new Error("No definition found");
    return JSON.parse(text);
  } catch (e) {
    return {
      word: word,
      pronunciation: "/.../",
      meaning: "Loading failed",
      type: "unknown"
    }
  }
}

export const generateRandomTopic = async (): Promise<Omit<Article, 'id' | 'date' | 'isToday'>> => {
  const categories = Object.values(Category).join(', ');
  const prompt = `
    Generate 1 interesting, random English article idea.
    Topics selected randomly from: ${categories}.
    Level: IELTS 6.0.
    Return a JSON array with 1 item.
  `;
  
  try {
     const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: topicSchema,
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response");
    const data = JSON.parse(text);
    return data[0];
  } catch (e) {
    console.error(e);
    return {
        title: "Serendipity in Science",
        summary: "Accidental discoveries that changed the world.",
        category: "Science",
        coverKeyword: "laboratory",
        difficulty: "IELTS 6.5"
    }
  }
}

// --- Helper Functions for Audio ---

function addWavHeader(samples: Uint8Array, sampleRate: number = 24000, numChannels: number = 1, bitDepth: number = 16): Uint8Array {
  const buffer = new ArrayBuffer(44 + samples.length);
  const view = new DataView(buffer);

  // RIFF identifier
  writeString(view, 0, 'RIFF');
  // file length
  view.setUint32(4, 36 + samples.length, true);
  // RIFF type
  writeString(view, 8, 'WAVE');
  // format chunk identifier
  writeString(view, 12, 'fmt ');
  // format chunk length
  view.setUint32(16, 16, true);
  // sample format (1 is PCM)
  view.setUint16(20, 1, true);
  // channel count
  view.setUint16(22, numChannels, true);
  // sample rate
  view.setUint32(24, sampleRate, true);
  // byte rate (sample rate * block align)
  view.setUint32(28, sampleRate * numChannels * (bitDepth / 8), true);
  // block align (channel count * bytes per sample)
  view.setUint16(32, numChannels * (bitDepth / 8), true);
  // bits per sample
  view.setUint16(34, bitDepth, true);
  // data chunk identifier
  writeString(view, 36, 'data');
  // data chunk length
  view.setUint32(40, samples.length, true);

  // Write the PCM samples
  const bytes = new Uint8Array(buffer);
  bytes.set(samples, 44);

  return bytes;
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}
