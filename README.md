<div align="center">

# 💬 ChatApp

**Real-time 1-to-1 chat with video calls, voice messages, and 32 themes**

Built with React, AWS Serverless, and WebRTC

[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React_18-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://reactjs.org/)
[![AWS Lambda](https://img.shields.io/badge/AWS_Lambda-232F3E?style=flat-square&logo=amazon-aws&logoColor=white)](https://aws.amazon.com/)
[![DynamoDB](https://img.shields.io/badge/DynamoDB-4053D6?style=flat-square&logo=amazon-dynamodb&logoColor=white)](https://aws.amazon.com/dynamodb/)
[![WebRTC](https://img.shields.io/badge/WebRTC-333333?style=flat-square&logo=webrtc&logoColor=white)](https://webrtc.org/)

[Features](#-features) · [Quick Start](#-quick-start) · [Tech Stack](#-tech-stack) · [API](#-api-reference) · [Team](#-team)

</div>

---

## ✨ Features

| Category | Highlights |
|----------|-----------|
| 💬 **Messaging** | Real-time chat via WebSocket, image & file sharing, reply, forward, pin, edit & delete messages, emoji reactions, stickers, clickable URLs |
| 📹 **Video Calls** | Peer-to-peer WebRTC, mute/unmute, camera toggle, fullscreen, call timer, quality indicator |
| 🎤 **Voice Messages** | Record, preview, waveform visualization, play/pause controls |
| 👥 **Social** | Friend requests, block/unblock users, online presence, last seen, typing indicators, read receipts |
| 🎨 **UI/UX** | 32 themes (light & dark), responsive design, collapsible sidebar, context menus, double-tap to like |

## ⚡ Quick Start

**Prerequisites:** Node.js 18+ and npm

```bash
# 1. Start the backend
cd backend
npm install
npm run dev:install   # first time only — installs DynamoDB Local
npm run dev

# 2. In a new terminal, start the frontend
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** and start chatting! 🎉

> **Ports:** REST API → `localhost:3001/local` · WebSocket → `localhost:3003` · DynamoDB → `localhost:8000`

### Environment Variables

Copy the `.env.example` in each directory to `.env`:

```env
# backend/.env
JWT_SECRET=your-secret-key-here
IS_OFFLINE=true

# frontend/.env
VITE_API_URL=http://localhost:3001/local
VITE_WS_URL=ws://localhost:3003
```

## 🚀 Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Frontend** | React 18 · TypeScript · Vite · TailwindCSS · DaisyUI · Zustand |
| **Backend** | Node.js 18 · TypeScript · AWS Lambda · API Gateway · DynamoDB |
| **Real-Time** | WebSocket · WebRTC · Serverless Offline |
| **Auth** | JWT-based authentication |

## 🔌 API Reference

<details>
<summary><b>REST Endpoints</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/auth/register` | Register new user |
| `POST` | `/auth/login` | Login & get JWT |
| `GET` | `/auth/users` | Search users |
| `GET` | `/conversations` | List conversations |
| `GET` | `/conversations/:id` | Get conversation |
| `POST` | `/messages` | Send message |
| `GET` | `/messages/:conversationId` | Get messages |
| `PUT` | `/messages/:id/read` | Mark as read |
| `POST` | `/friends/request` | Send friend request |
| `POST` | `/friends/accept` | Accept request |
| `POST` | `/friends/reject` | Reject request |
| `GET` | `/friends` | List friends |
| `GET` | `/friends/requests` | List pending requests |

</details>

<details>
<summary><b>WebSocket Events</b></summary>

| Event | Description |
|-------|-------------|
| `$connect` / `$disconnect` | Connection lifecycle (JWT auth) |
| `sendMessage` | Send real-time message |
| `typing` | Broadcast typing indicator |
| `presence` | Online/offline status |
| `markRead` | Read receipts |
| `videoCall` | Video call signaling (offer/answer/ICE) |
| `messageAction` | Sync reactions, edits & deletions |
| `blockUser` / `unblockUser` | Block management with notifications |

</details>

<details>
<summary><b>📁 Project Structure</b></summary>

```
├── backend/
│   ├── src/
│   │   ├── handlers/          # Lambda handlers (auth, messages, friends, websocket)
│   │   ├── middleware/         # Auth middleware
│   │   ├── services/          # DynamoDB services
│   │   ├── types/             # TypeScript types
│   │   └── utils/             # Helpers
│   └── serverless.yml         # Infrastructure config
│
└── frontend/
    ├── src/
    │   ├── api/               # API clients
    │   ├── components/        # Auth, Landing, Chat (layout, sidebar, video, etc.)
    │   ├── stores/            # Zustand state management
    │   ├── websocket/         # WebSocket client
    │   ├── constants/         # Theme config
    │   └── types/             # TypeScript types
    └── vite.config.ts
```

</details>

---

## 👥 Team

| # | Name | ID No |
|--:|------|-------|
| 1 | ABENEZER ENDALEW | 0066/15 |
| 2 | ABIGIYA WONDWOSEN | 0071/15 |
| 3 | BIKILA KENENI | 0225/15 |
| 4 | FIRAOL TSAGAYE | 0248/15 |
| 5 | HAYU YONATAN | 0538/15 |
| 6 | LETERA TUJO | 0677/15 |

## 📄 License

MIT — free to use for learning or building your own chat app.

<div align="center">

Made with TypeScript and AWS Serverless

</div>
