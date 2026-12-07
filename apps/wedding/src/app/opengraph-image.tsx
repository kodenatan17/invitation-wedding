import { ImageResponse } from 'next/og';
import { defaultWeddingContent } from '@/content/wedding';

export const runtime = 'edge';
export const alt = defaultWeddingContent.meta.title;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  const { groom, bride } = defaultWeddingContent.couple;
  const primaryEvent = defaultWeddingContent.events[0];

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(145deg, #fff6ec 0%, #f4dfcf 55%, #e8c7b4 100%)',
          color: '#3b2319',
          fontFamily: 'Georgia, serif',
          padding: '60px',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: '28px',
            border: '2px solid rgba(168, 100, 70, 0.45)',
            borderRadius: '28px',
            display: 'flex',
          }}
        />
        <p
          style={{
            fontSize: 22,
            letterSpacing: '0.28em',
            textTransform: 'uppercase',
            color: '#846050',
            marginBottom: 16,
          }}
        >
          THE WEDDING OF
        </p>
        <h1
          style={{
            fontSize: 108,
            fontWeight: 600,
            margin: 0,
            lineHeight: 1.05,
            color: '#3b2319',
          }}
        >
          {groom.name} &amp; {bride.name}
        </h1>
        {primaryEvent ? (
          <p
            style={{
              fontSize: 28,
              color: '#a86446',
              marginTop: 28,
              letterSpacing: '0.12em',
            }}
          >
            {primaryEvent.dateLabel}
          </p>
        ) : null}
        <p style={{ fontSize: 20, color: '#6c4a3a', marginTop: 14 }}>
          {defaultWeddingContent.meta.hashtag}
        </p>
      </div>
    ),
    { ...size },
  );
}
