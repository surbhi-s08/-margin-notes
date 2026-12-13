# Margin Notes: full stack blog

**Stack:** Node.js, Express, SQLite (built into Node), HTML/CSS/JavaScript.

## Run
Needs Node.js 22.13 or newer.

    npm install
    npm start

Open http://localhost:3000, create an account, and publish a post.

## API
| Method | Endpoint | Login | Purpose |
|---|---|---|---|
| POST | /api/register, /api/login | No | Get a session token |
| POST | /api/logout | Yes | End the session |
| GET | /api/posts?page=1&q=text | No | List and search |
| GET | /api/posts/:id | No | Post details |
| POST | /api/posts | Yes | Create |
| PUT | /api/posts/:id | Author | Edit |
| DELETE | /api/posts/:id | Author | Delete |

Send the token as `Authorization: Bearer <token>`.

## Database
`users`, `sessions`, `posts` (posts.author_id references users.id). Created in `blog.db` on first run.

## Security and validation
Passwords are salted and hashed with scrypt; session tokens are stored hashed and expire after 7 days.
SQL uses parameters, output is HTML-escaped, and the server validates every input.
Before deploying publicly, add HTTPS and login rate limiting.
