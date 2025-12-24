# YouTube Search Library

A modern YouTube video search application built with Next.js 14, Tailwind CSS, and Elasticsearch Serverless. This project demonstrates powerful full-text search capabilities with a beautiful, responsive UI.

## Features

- 🔍 **Search-as-you-type** with debounced queries
- 🎯 **Fuzzy search** that handles typos automatically
- ✨ **Highlighted search terms** in results
- 📱 **Fully responsive** design
- ⚡ **Fast and efficient** search using Elasticsearch
- 🎨 **Modern UI** with Tailwind CSS

## Prerequisites

- Node.js 18+ installed
- An Elastic Cloud Serverless account (or Elasticsearch instance)
- Your Elastic Cloud ID and API Key

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Create a `.env.local` file in the root directory:
   ```env
   ELASTIC_CLOUD_ID=your-cloud-id-here
   ELASTIC_API_KEY=your-api-key-here
   ```
   
   Or if using an endpoint:
   ```env
   ELASTIC_ENDPOINT=https://your-endpoint.es.io:443
   ELASTIC_API_KEY=your-api-key-here
   ```

3. **Index your videos:**
   ```bash
   npm run index
   ```
   This will read `data/videos.json` and index all videos into Elasticsearch.

4. **Start the development server:**
   ```bash
   npm run dev
   ```

5. **Open your browser:**
   Navigate to [http://localhost:3000](http://localhost:3000)

## Project Structure

```
├── app/
│   ├── api/
│   │   └── search/
│   │       └── route.ts          # Elasticsearch search API
│   ├── globals.css                # Global styles
│   ├── layout.tsx                 # Root layout
│   └── page.tsx                   # Main search page
├── data/
│   └── videos.json                # Video data
├── scripts/
│   └── index-videos.ts            # Script to index videos
└── package.json
```

## Data Structure

Each video in `data/videos.json` should have:
- `id`: Unique identifier
- `title`: Video title
- `description`: Video description
- `thumbnail_url`: Thumbnail image URL
- `video_url`: YouTube video URL
- `tags`: Array of tag strings
- `published_date`: Publication date (YYYY-MM-DD)

## API Endpoints

### GET `/api/search?q={query}`

Searches for videos matching the query string.

**Query Parameters:**
- `q`: Search query string

**Response:**
```json
{
  "results": [
    {
      "id": "1",
      "title": "Video Title",
      "description": "Video description...",
      "thumbnail_url": "...",
      "video_url": "...",
      "tags": ["tag1", "tag2"],
      "published_date": "2024-01-15",
      "highlights": {
        "title": ["Video <em>Title</em>"],
        "description": ["Video <em>description</em>..."]
      },
      "score": 1.5
    }
  ],
  "total": 1
}
```

## Technologies Used

- **Next.js 14** - React framework with App Router
- **TypeScript** - Type-safe development
- **Tailwind CSS** - Utility-first CSS framework
- **Elasticsearch** - Search and analytics engine
- **Lucide React** - Icon library

## License

MIT

