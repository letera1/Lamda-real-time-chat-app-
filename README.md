<div align="center">

# 💬 ChatApp

### Real-Time Chat Application with Video Calling & Voice Messages

A modern, feature-rich 1-to-1 chat application built with AWS Serverless architecture

[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactjs.org/)
[![AWS](https://img.shields.io/badge/AWS-232F3E?style=for-the-badge&logo=amazon-aws&logoColor=white)](https://aws.amazon.com/)
[![DynamoDB](https://img.shields.io/badge/DynamoDB-4053D6?style=for-the-badge&logo=amazon-dynamodb&logoColor=white)](https://aws.amazon.com/dynamodb/)
[![WebRTC](https://img.shields.io/badge/WebRTC-333333?style=for-the-badge&logo=webrtc&logoColor=white)](https://webrtc.org/)

[Features](#-features) • [Quick Start](#-quick-start) • [Tech Stack](#-tech-stack) • [API](#-api-endpoints) • [Project Structure](#-project-structure)

</div>

---

## 🚀 Tech Stack

<table>
<tr>
<td align="center" width="50%">

### Frontend
🎨 **React 18** + TypeScript + Vite  
💅 **TailwindCSS** + DaisyUI (32 themes)  
🎭 **Zustand** for state management  
📱 Fully responsive design

</td>
<td align="center" width="50%">

### Backend
⚡ **Node.js 18** + TypeScript  
🔌 **AWS Lambda** + API Gateway  
💾 **DynamoDB** Local  
🌐 **WebSocket** + REST API

</td>
</tr>
<tr>
<td align="center" width="50%">

### Real-Time
📹 **WebRTC** peer-to-peer video  
🔊 Voice message recording  
⚡ Live typing indicators  
✅ Read receipts & presence

</td>
<td align="center" width="50%">

### Infrastructure
☁️ **Serverless Framework**  
🔐 **JWT** authentication  
📦 Offline development ready  
🚀 Production-ready architecture

</td>
</tr>
</table>

## ⚡ Quick Start

### 📦 Prerequisites
- Node.js 18+
- npm or yarn

### 🔧 Backend Setup

```bash
cd backend
npm install

# First time only - installs DynamoDB Local
npm run dev:install

# Start the backend server
npm run dev
```

<details>
<summary>🎯 Backend will be running on:</summary>

- 🌐 REST API: `http://localhost:3001/local`
- 🔌 WebSocket: `ws://localhost:3003`
- 💾 DynamoDB: `localhost:8000`

</details>

### 🎨 Frontend Setup

```bash
cd frontend
npm install

# Start the development server
npm run dev
```

<details>
<summary>🎯 Frontend will be running on:</summary>

- 🚀 App: `http://localhost:5173`

</details>

### 🎉 You're all set!
Open your browser and navigate to `http://localhost:5173` to start chatting!

## ✨ Features

<table>
<tr>
<td width="50%">

### 💬 Core Messaging
- ✅ User registration & JWT authentication
- ✅ Real-time messaging via WebSocket
- ✅ Polling fallback when WebSocket unavailable
- ✅ Image & file sharing (base64)
- ✅ Friend system (send/accept/reject requests)

### ⚡ Real-Time Features
- ✅ Typing indicators
- ✅ Read receipts (sent/delivered/seen)
- ✅ Online/offline presence status
- ✅ Last seen timestamps
- ✅ Real-time reaction sync
- ✅ Real-time message deletion sync
- ✅ Real-time message edit sync

### 📹 Video Calling
- ✅ WebRTC peer-to-peer video calls
- ✅ Incoming call notifications
- ✅ Accept/decline calls
- ✅ Mute/unmute audio
- ✅ Enable/disable video
- ✅ Switch camera (mobile)
- ✅ Fullscreen mode
- ✅ Call duration timer
- ✅ Connection quality indicator
- ✅ Auto-decline calls from blocked users

</td>
<td width="50%">

### 🎤 Voice Messages
- ✅ Record voice messages
- ✅ Waveform visualization
- ✅ Play/pause controls
- ✅ Duration display
- ✅ Preview before sending

### 👥 User Management
- ✅ Block/Unblock users
- ✅ Blocked users cannot send messages
- ✅ Blocked users cannot make video calls
- ✅ Real-time block notification
- ✅ Blocked user banner in chat
- ✅ Persisted block list

### 🎨 UI/UX
- ✅ Beautiful landing page
- ✅ **32 theme options** (light/dark variants)
- ✅ Telegram-style modern UI
- ✅ Fully responsive (mobile to desktop)
- ✅ Collapsible sidebar
- ✅ Emoji picker with categories
- ✅ Sticker support
- ✅ Message reactions (👍❤️😂😮😢🔥)
- ✅ Reply to messages
- ✅ Pin/unpin messages
- ✅ Forward messages
- ✅ Search in conversation
- ✅ Image preview modal
- ✅ Context menu (right-click)
- ✅ Touch-friendly mobile controls
- ✅ Double-tap to like (mobile)
- ✅ Heart animation on like

</td>
</tr>
</table>

### 📝 Advanced Messaging
- ✅ Voice messages (record & send)
- ✅ Edit messages (own messages only)
- ✅ Delete for me
- ✅ Delete for everyone (synced in real-time)
- ✅ Edited message indicator
- ✅ Deleted message placeholder
- ✅ Clickable URLs in messages

### ⚙️ Chat Management (Three-Dot Menu)
- ✅ Pin/Unpin chat
- ✅ Search in chat
- ✅ Mute notifications (with duration options)
- ✅ View media count
- ✅ View links count
- ✅ Block user
- ✅ Clear chat history

## 📁 Project Structure

```
chatApp/
├── 🔧 backend/
│   ├── src/
│   │   ├── handlers/
│   │   │   ├── 🔐 auth.ts              # Login/Register
│   │   │   ├── 💬 conversations.ts     # Conversation CRUD
│   │   │   ├── 📨 messages.ts          # Message CRUD
│   │   │   ├── 👥 friends.ts           # Friend system
│   │   │   └── websocket/
│   │   │       ├── 🔌 connect.ts       # WS connection
│   │   │       ├── 🔌 disconnect.ts    # WS disconnect
│   │   │       ├── 💬 sendMessage.ts   # Real-time messages
│   │   │       ├── ⌨️  typing.ts        # Typing indicator
│   │   │       ├── 🟢 presence.ts      # Online status
│   │   │       ├── ✅ markRead.ts      # Read receipts
│   │   │       ├── 📹 videoCall.ts     # Video call signaling
│   │   │       └── ⚡ messageAction.ts # Reactions/delete/edit sync
│   │   ├── middleware/                 # Auth middleware
│   │   ├── services/                   # DynamoDB services
│   │   ├── types/                      # TypeScript types
│   │   └── utils/                      # Helpers
│   ├── serverless.yml                  # Infrastructure config
│   └── package.json
│
└── 🎨 frontend/
    ├── src/
    │   ├── api/                        # API clients
    │   ├── components/
    │   │   ├── Auth/                   # Login/Register
    │   │   ├── Landing/                # Landing page
    │   │   └── Chat/
    │   │       ├── ChatLayout.tsx      # Main layout
    │   │       ├── ChatWindow.tsx      # Message area
    │   │       ├── Sidebar.tsx         # Conversation list
    │   │       ├── MessageInput.tsx    # Input with emoji/voice
    │   │       ├── VideoCall.tsx       # Video call UI
    │   │       ├── FriendsPanel.tsx    # Friend management
    │   │       └── ...
    │   ├── stores/                     # Zustand state
    │   ├── websocket/                  # WebSocket client
    │   ├── constants/                  # Themes config
    │   └── types/                      # TypeScript types
    └── package.json
```

## 🔌 API Endpoints

### 🌐 REST API

<table>
<tr>
<th>Method</th>
<th>Endpoint</th>
<th>Description</th>
</tr>
<tr><td colspan="3" align="center"><b>🔐 Authentication</b></td></tr>
<tr><td><code>POST</code></td><td><code>/auth/register</code></td><td>Register new user</td></tr>
<tr><td><code>POST</code></td><td><code>/auth/login</code></td><td>Login & get JWT</td></tr>
<tr><td><code>GET</code></td><td><code>/auth/users</code></td><td>Search users</td></tr>

<tr><td colspan="3" align="center"><b>💬 Conversations</b></td></tr>
<tr><td><code>GET</code></td><td><code>/conversations</code></td><td>List conversations</td></tr>
<tr><td><code>GET</code></td><td><code>/conversations/:id</code></td><td>Get conversation</td></tr>

<tr><td colspan="3" align="center"><b>📨 Messages</b></td></tr>
<tr><td><code>POST</code></td><td><code>/messages</code></td><td>Send message</td></tr>
<tr><td><code>GET</code></td><td><code>/messages/:conversationId</code></td><td>Get messages</td></tr>
<tr><td><code>PUT</code></td><td><code>/messages/:id/read</code></td><td>Mark as read</td></tr>

<tr><td colspan="3" align="center"><b>👥 Friends</b></td></tr>
<tr><td><code>POST</code></td><td><code>/friends/request</code></td><td>Send friend request</td></tr>
<tr><td><code>POST</code></td><td><code>/friends/accept</code></td><td>Accept request</td></tr>
<tr><td><code>POST</code></td><td><code>/friends/reject</code></td><td>Reject request</td></tr>
<tr><td><code>GET</code></td><td><code>/friends</code></td><td>List friends</td></tr>
<tr><td><code>GET</code></td><td><code>/friends/requests</code></td><td>List pending requests</td></tr>
</table>

### 🔌 WebSocket Routes

<table>
<tr>
<th>Route</th>
<th>Description</th>
</tr>
<tr><td><code>$connect</code></td><td>🔐 Connect with JWT token</td></tr>
<tr><td><code>$disconnect</code></td><td>👋 Handle disconnect</td></tr>
<tr><td><code>sendMessage</code></td><td>💬 Send real-time message</td></tr>
<tr><td><code>typing</code></td><td>⌨️ Broadcast typing indicator</td></tr>
<tr><td><code>presence</code></td><td>🟢 Update online/offline status</td></tr>
<tr><td><code>markRead</code></td><td>✅ Mark messages as read</td></tr>
<tr><td><code>videoCall</code></td><td>📹 Video call signaling (offer/answer/ICE)</td></tr>
<tr><td><code>messageAction</code></td><td>⚡ Sync reactions/delete/edit between users</td></tr>
<tr><td><code>blockUser</code></td><td>🚫 Block a user (notifies blocked user)</td></tr>
<tr><td><code>unblockUser</code></td><td>✅ Unblock a user (notifies unblocked user)</td></tr>
</table>

## 🔐 Environment Variables

### Backend Configuration

Create a `.env` file in the `backend` directory:

```env
JWT_SECRET=your-secret-key-here
IS_OFFLINE=true
```

### Frontend Configuration

Create a `.env` file in the `frontend` directory:

```env
VITE_API_URL=http://localhost:3001/local
VITE_WS_URL=ws://localhost:3003
```

> 💡 **Tip:** Copy `.env.example` files and rename them to `.env` in both directories

## 📱 Responsive Breakpoints

<table>
<tr>
<th>Breakpoint</th>
<th>Width</th>
<th>Target Device</th>
<th>Icon</th>
</tr>
<tr><td><code>xs</code></td><td>375px</td><td>Small phones</td><td>📱</td></tr>
<tr><td><code>sm</code></td><td>640px</td><td>Large phones</td><td>📱</td></tr>
<tr><td><code>md</code></td><td>768px</td><td>Tablets</td><td>📱</td></tr>
<tr><td><code>lg</code></td><td>1024px</td><td>Laptops</td><td>💻</td></tr>
<tr><td><code>xl</code></td><td>1280px</td><td>Desktops</td><td>🖥️</td></tr>
<tr><td><code>2xl</code></td><td>1536px</td><td>Large desktops</td><td>🖥️</td></tr>
<tr><td><code>3xl</code></td><td>1920px</td><td>Ultra-wide</td><td>🖥️</td></tr>
</table>

---

## 👥 Group Members

| # | Name | ID No |
|---:|------|-------|
| 1 | ABENEZER ENDALEW | 0066/15 |
| 2 | ABIGIYA WONDWOSEN | 0071/15 |
| 3 | BIKILA KENENI | 0225/15 |
| 4 | FIRAOL TSAGAYE | 0248/15 |
| 5 | HAYU YONATAN | 0538/15 |
| 6 | LETERA TUJO | 0677/15 |

<div align="center">

## 🎨 32 Beautiful Themes

Light & Dark variants of: Cupcake, Bumblebee, Emerald, Corporate, Synthwave, Retro, Cyberpunk, Valentine, Halloween, Garden, Forest, Aqua, Lofi, Pastel, Fantasy, Wireframe, Black, Luxury, Dracula, CMYK, Autumn, Business, Acid, Lemonade, Night, Coffee, Winter, Dim, Nord, Sunset

---

## 📄 License

MIT License - feel free to use this project for learning or building your own chat application!

---

Made with TypeScript, and AWS Serverless

</div>
