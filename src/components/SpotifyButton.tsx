import { spotifySearchUrl } from '../lib/library';

/** Opens the saved Spotify link (the Spotify app opens on phones), or a Spotify search. */
export default function SpotifyButton({
  url,
  search,
  kind = 'song',
}: {
  url?: string;
  search: string;
  kind?: 'song' | 'artist';
}) {
  return (
    <a
      className="spotify-button"
      href={url || spotifySearchUrl(search, kind)}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span className="spotify-dot" aria-hidden />
      {url ? 'Spotify' : 'Search on Spotify'}
    </a>
  );
}
