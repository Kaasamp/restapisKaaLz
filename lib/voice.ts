export type VoiceLang = 'jp' | 'id';

let currentAudio: HTMLAudioElement | null = null;
const audioCache = new Map<string, string>();

async function getAudioUrl(text: string, lang: VoiceLang): Promise<string> {
  const key = `${lang}:${text}`;
  if (audioCache.has(key)) {
    return audioCache.get(key)!;
  }

  const apiUrl = `/api/tts?lang=${lang}&text=${encodeURIComponent(text)}`;
  const res = await fetch(apiUrl);
  if (!res.ok) throw new Error('Gagal mengambil audio TTS');

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  audioCache.set(key, objectUrl);
  return objectUrl;
}

export function preloadVoices(texts: string[], lang: VoiceLang = 'jp') {
  if (typeof window === 'undefined') return;
  texts.forEach((text) => {
    getAudioUrl(text, lang).catch(() => {});
  });
}

export async function speak(text: string, lang: VoiceLang = 'jp') {
  if (typeof window === 'undefined') return;

  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
  }

  try {
    const url = await getAudioUrl(text, lang);
    const audio = new Audio(url);
    audio.volume = 0.9;
    currentAudio = audio;
    await audio.play();
  } catch (err) {
    console.warn('[TTS Play]:', err);
  }
}