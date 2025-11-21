# Conversation Validator UI

A modern UI application for validating and tagging conversations from flow runs. Built with React, TypeScript, shadcn/ui, TanStack Query, and Zod.

## Features

- **Email-based Authentication**: Simple login system with email and name
- **Organization Filtering**: Select organizations to view their flow runs
- **Flow Runs Display**: View all flow runs for a selected organization
- **Conversation Viewer**: Display JSON conversation data from S3 URLs
- **Tagging System**: Mark conversations as valid, invalid, or other
- **Persistent Storage**: Tags are saved in localStorage (can be easily migrated to a database)

## Tech Stack

- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **shadcn/ui** - UI components (based on Radix UI)
- **TanStack Query** - Data fetching and caching
- **Zod** - Form validation
- **React Hook Form** - Form management
- **Tailwind CSS** - Styling
- **Biome** - Linting and formatting
- **Bun** - Package manager and runtime

## Getting Started

### Prerequisites

- Bun installed on your system

### Installation

1. Install dependencies:
```bash
bun install
```

2. Start the development server:
```bash
bun run dev
```

3. Open your browser to `http://localhost:3007`

### Building for Production

```bash
bun run build
```

The built files will be in the `dist` directory.

## Project Structure

```
src/
├── components/
│   ├── ui/              # shadcn UI components
│   ├── flow-runs-list.tsx
│   └── conversation-viewer.tsx
├── hooks/
│   ├── use-auth.ts
│   └── use-toast.ts
├── lib/
│   ├── auth.ts          # Authentication utilities
│   ├── dummy-data.ts    # Dummy data for development
│   └── utils.ts         # Utility functions
├── pages/
│   ├── login.tsx
│   └── dashboard.tsx
├── services/
│   └── api.ts           # API service functions
├── types/
│   └── index.ts         # TypeScript type definitions
├── App.tsx
├── main.tsx
└── index.css
```

## Usage

1. **Login**: Enter your email and name to access the application
2. **Select Organization**: Choose an organization from the dropdown
3. **View Flow Runs**: Browse through the list of flow runs for the selected organization
4. **View Conversation**: Click on a flow run to view its conversation data
5. **Tag Conversations**: Use the Valid, Invalid, or Other buttons to tag conversations
6. **View JSON**: Switch between raw JSON and formatted views

## Data Structure

The application uses dummy data for organizations and flow runs. The flow runs include:
- Flow run ID
- Flow name
- Channel type (incoming_call, api_request, etc.)
- Status
- JSON URL pointing to conversation data in S3

Tags are stored in localStorage with the following structure:
```typescript
{
  id: string
  flowRunId: string
  tag: 'valid' | 'invalid' | 'other'
  createdAt: string
}
```

## Future Enhancements

- Replace dummy data with actual API calls to your database
- Migrate tag storage from localStorage to a database table
- Add filtering and search capabilities
- Add export functionality for tagged conversations
- Add user management and permissions
- Add analytics and reporting

## Development

### Linting

```bash
bun run lint
```

### Formatting

```bash
bun run format
```

### Check (lint + format)

```bash
bun run check
```

## License

Private project

