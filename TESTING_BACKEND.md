# Testing with Backend API

## Prerequisites

1. **Database Migration**: Run the migration in `contacto-core-db`:
   ```bash
   cd contacto-core-db
   # Run migration 0296_create_conversation_validation_table.sql
   ```

2. **Backend Server**: Ensure the `contacto-core` Flask server is running:
   ```bash
   cd contacto-core
   # Start your Flask server (usually on port 5000)
   ```

3. **Environment Variables**: Create `.env` file in `data-labelling-UI`:
   ```
   VITE_API_BASE_URL=http://localhost:5000/v1
   ```

## Setup Steps

### 1. Create `.env` file
```bash
cd data-labelling-UI
echo "VITE_API_BASE_URL=http://localhost:5000/v1" > .env
```

### 2. Update Authentication Headers

The backend requires:
- `Authorization: Bearer <token>` - Auth token from login
- `AOM-UUID: <uuid>` - AccountOrgMapping UUID (organization mapping)

You'll need to update `src/lib/api-config.ts` to get these from your auth system.

### 3. Start Frontend
```bash
cd data-labelling-UI
npm run dev
```

## Testing Flow

1. **Login**: Authenticate and get token + AOM-UUID
2. **Select Organization**: Choose an org (uses auth_id)
3. **View Flow Runs**: Should fetch from `/v1/flow-runs`
4. **Tag Conversations**: Stored in localStorage (no backend call)
5. **Submit**: Sends to `/v1/conversation-validation/submitted`
6. **View Submitted**: Fetches from `/v1/conversation-validation/submitted`

## API Endpoints

- `GET /v1/flow-runs` - Get flow runs for organization
- `GET /v1/conversation-validation/tags/<id>` - Get tag for submitted conversation
- `GET /v1/conversation-validation/submitted` - Get all submitted conversations
- `POST /v1/conversation-validation/submitted` - Submit conversations
- `PUT /v1/conversation-validation/submitted/<id>` - Update tag
- `DELETE /v1/conversation-validation/submitted/<id>` - Unmark submission

## Troubleshooting

- **401 Unauthorized**: Check auth token and AOM-UUID headers
- **404 Not Found**: Verify backend routes are registered
- **500 Error**: Check database migration was run
- **CORS Issues**: Ensure backend allows frontend origin

