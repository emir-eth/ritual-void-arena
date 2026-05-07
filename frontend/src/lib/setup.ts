export function isConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_MEME_FACTORY_ADDRESS && process.env.NEXT_PUBLIC_ARENA_ENGAGEMENT_ADDRESS);
}

