# Mini SNS

Mini SNS is a small social network built with Node.js, Express, EJS, and MongoDB. Users can register, log in, publish posts, like, comment, add friends, and review simple profile analytics.

This project is a good portfolio piece for backend or full-stack internship applications because it shows:

- Authentication with hashed passwords
- Session-based login flow
- CRUD-style social features
- MongoDB modeling with Mongoose
- Server-side rendering with EJS
- Basic production readiness for deployment

## Features

- User registration and login
- Password hashing with `bcrypt`
- Create posts with character limits
- Like and unlike posts
- Add and delete comments
- Add and remove friends
- Feed filtered by your network
- Personal profile page with activity stats
- Flash messages for user feedback
- Health check endpoint for deployment

## Tech Stack

- Node.js
- Express
- MongoDB + Mongoose
- EJS
- Bootstrap 5

## Project Structure

```text
mini-sns/
├── app.js
├── models/
├── public/
├── views/
├── .env.example
├── .gitignore
├── package.json
└── render.yaml
```

## Local Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create a `.env` file or export the variables manually.

Example values:

```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/my_first_db
SESSION_SECRET=change-this-secret
NODE_ENV=development
```

PowerShell example:

```powershell
$env:PORT="3000"
$env:MONGODB_URI="mongodb://localhost:27017/my_first_db"
$env:SESSION_SECRET="change-this-secret"
$env:NODE_ENV="development"
npm start
```

### 3. Start MongoDB

Make sure MongoDB is running locally.

### 4. Run the app

```bash
npm start
```

Open:

```text
http://localhost:3000
```

## Scripts

- `npm start`: starts the server
- `npm test`: checks server syntax with Node

## Main Routes

- `GET /` home and login page
- `GET /posts` feed page
- `GET /write` create post page
- `GET /friends/list` friends page
- `GET /profile` user profile dashboard
- `GET /health` deployment health check

## Deployment

This project includes a `render.yaml` file for Render deployment.

### Render setup

1. Push this repository to GitHub.
2. Create a new Web Service on Render.
3. Connect the GitHub repository.
4. Add the `MONGODB_URI` environment variable with your MongoDB Atlas connection string.
5. Render will use:

- Build command: `npm install`
- Start command: `npm start`

## Portfolio Notes

If you present this in your internship portfolio, highlight these points:

- Designed a mini social network with authentication and social interactions
- Built backend routes and MongoDB schemas for posts, comments, likes, and friends
- Improved UX with validation, flash messages, profile analytics, and empty states
- Prepared the app for deployment and public code review on GitHub

## Suggested Next Improvements

- Profile avatar upload
- Edit profile and bio
- Edit posts
- Search and pagination
- Automated tests
- Docker support

## Author

Hector Rene Conde Chuquimia  
GitHub: [tato312-ux](https://github.com/tato312-ux)
