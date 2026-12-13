# Margin Notes – Full-Stack Blog Management Website

Margin Notes is a full-stack blog management application that allows users to create, explore, manage, and publish blog posts. It provides user authentication, profile management, category-based filtering, and secure post management.

# Screenshots and visual representation

Website screenshots and visual references are available in the following Google Drive folder:

📸 [View Margin Notes Screenshots](https://drive.google.com/drive/folders/1G_xVTwePeLluv1oWS8RXDqa4gx1kLR2K?usp=sharing)

## Tech Stack

**Frontend**
- HTML5
- CSS3
- JavaScript

**Backend**
- Node.js
- Express.js

**Database**
- SQLite (`node:sqlite`)

## Features

### User Authentication
- User registration and login.
- Secure password hashing.
- Token-based session authentication.
- Logout functionality.

### Blog Management
- Create, read, update, and delete blog posts.
- Only post owners can edit or delete their posts.
- View individual blog details.
- Manage personal blog posts.

### Explore and Search
- Browse blog posts.
- Search blogs by text.
- Filter posts by category.
- Pagination for blog listings.

### User Profile
- View profile information.
- Edit full name and mobile number.
- Email address remains read-only.

### Validation and Security
- Password hashing using salted scrypt.
- Hashed session tokens with a 7-day expiry.
- Parameterized SQL queries.
- HTML output escaping.
- Server-side input validation.
- Authorization checks for post ownership.
- Error handling for invalid requests.

## API Documentation

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/register` | Public | Register a user |
| POST | `/api/login` | Public | Authenticate a user |
| GET | `/api/me` | Login required | Get current user |
| PUT | `/api/me` | Login required | Update profile |
| POST | `/api/logout` | Login required | End session |
| GET | `/api/posts` | Public | List and search posts |
| GET | `/api/posts/:id` | Public | Get post details |
| GET | `/api/my-posts` | Login required | Get user's posts |
| POST | `/api/posts` | Login required | Create a post |
| PUT | `/api/posts/:id` | Post owner | Update a post |
| DELETE | `/api/posts/:id` | Post owner | Delete a post |

Authenticated requests use:

`Authorization: Bearer <token>`

## Database Structure

The application uses SQLite to store data locally.

- `users` – user account and profile information.
- `sessions` – hashed authentication tokens and expiry information.
- `posts` – blog content, categories, author references, and timestamps.

The `blog.db` database file is created automatically when the application starts for the first time.

## Project Status

The frontend, backend APIs, database integration, authentication, authorization, and core blog management workflows have been implemented and tested locally.

The project has not been deployed to a live hosting platform.

## Author

**Surbhi Singh**

GitHub: [surbhi-s08](https://github.com/surbhi-s08)

## License

Developed as part of an internship project to demonstrate full-stack web development skills.
