
const app = document.getElementById('app');
const nav = document.getElementById('nav');

let session = JSON.parse(localStorage.getItem('session') || 'null');

const esc = s => String(s).replace(/[&<>"']/g, c =>
  `&#${c.charCodeAt(0)};`
);

const date = s => new Date(s).toLocaleDateString(undefined, {
  dateStyle: 'medium'
});

const meta = p => `
  <p class="meta">By ${esc(p.author)} on ${date(p.created_at)}</p>
`;


// -------------------- SESSION --------------------

function setSession(s) {
  session = s;

  if (s) {
    localStorage.setItem('session', JSON.stringify(s));
  } else {
    localStorage.removeItem('session');
  }

  drawNav();
}


// -------------------- API --------------------

async function api(url, method = 'GET', body) {
  const headers = {
    'Content-Type': 'application/json'
  };

  if (session) {
    headers.Authorization = `Bearer ${session.token}`;
  }

  const res = await fetch('/api' + url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  }).catch(() => {
    throw new Error('Cannot reach the server. Check that it is running.');
  });

  const data = res.status === 204 ? null : await res.json();

  if (!res.ok) {
    if (res.status === 401 && url !== '/login') {
      setSession(null);
    }

    throw new Error(data?.error || 'Something went wrong.');
  }

  return data;
}


// -------------------- NAVIGATION --------------------

function drawNav() {
  nav.innerHTML = `
    <a href="#/">Home</a>
    <a href="#/explore">Explore</a>

    ${
      session
        ? `
          <a href="#/my-blogs">My Blogs</a>

          <a class="btn" href="#/new">New Post</a>

          <a href="#/profile" class="profile-link">
            <span class="profile-avatar">
              ${esc(
                (session.user.fullName ||
                session.user.username ||
                'U').charAt(0).toUpperCase()
              )}
            </span>

            <span>My Profile</span>
          </a>
        `
        : `
          <a href="#/login">Log in / Register</a>
        `
    }
  `;
}


// -------------------- BLOG CARD --------------------

function blogCard(p, showActions = false) {
  return `
    <article class="blog-card">

      <p class="category-tag">
        ${esc(p.category || 'Other')}
      </p>

      <h2>
        <a href="#/post/${p.id}">
          ${esc(p.title)}
        </a>
      </h2>

      ${meta(p)}

      <p>
        ${esc(p.content.slice(0, 180))}
        ${p.content.length > 180 ? '...' : ''}
      </p>

      <div class="row">

        <a class="btn" href="#/post/${p.id}">
          Read More
        </a>

        ${
          showActions
            ? `
              <a class="btn" href="#/edit/${p.id}">
                Edit
              </a>

              <button
                class="danger delete-blog"
                data-id="${p.id}"
              >
                Delete
              </button>
            `
            : ''
        }

      </div>
    </article>
  `;
}


// -------------------- DELETE BLOG --------------------

async function deleteBlog(id, returnTo = '#/my-blogs') {
  if (!confirm('Are you sure you want to delete this blog permanently?')) {
    return;
  }

  try {
    await api(`/posts/${id}`, 'DELETE');
    location.hash = returnTo;
  } catch (e) {
    showError(e);
  }
}

function attachDeleteEvents(returnTo) {
  app.querySelectorAll('.delete-blog').forEach(button => {
    button.onclick = () => {
      deleteBlog(button.dataset.id, returnTo);
    };
  });
}


// -------------------- HOME --------------------

async function home(page = 1, q = '') {
  const data = await api(
    `/posts?page=${page}&q=${encodeURIComponent(q)}`
  );

  app.innerHTML = `
    <section class="hero">

      <h1>Margin Notes</h1>

      <p>
        Discover stories, ideas and perspectives worth reading.
      </p>

      <a class="btn" href="#/explore">
        Explore Blogs
      </a>

    </section>

    <h1>Latest Blogs</h1>

    <form class="row" id="search-form">

      <input
        name="q"
        aria-label="Search blogs"
        placeholder="Search blogs..."
        value="${esc(q)}"
      >

      <button type="submit">Search</button>

    </form>

    <section class="blog-list">

      ${
        data.posts.length
          ? data.posts.map(p => blogCard(p)).join('')
          : '<p>No blogs found. Be the first to publish!</p>'
      }

    </section>

    <div class="row">

      ${page > 1 ? '<button id="prev">Newer</button>' : ''}

      <span class="meta">
        Page ${page} of ${data.pages}
      </span>

      ${page < data.pages ? '<button id="next">Older</button>' : ''}

    </div>
  `;

  app.querySelector('#search-form').onsubmit = e => {
    e.preventDefault();
    home(1, e.target.q.value).catch(showError);
  };

  app.querySelector('#prev')?.addEventListener('click', () => {
    home(page - 1, q).catch(showError);
  });

  app.querySelector('#next')?.addEventListener('click', () => {
    home(page + 1, q).catch(showError);
  });
}


// -------------------- EXPLORE --------------------

async function explore(page = 1, q = '', selectedCategory = 'All') {

  const categories = [
    'All',
    'Technology',
    'Education',
    'Lifestyle',
    'Personal',
    'Career',
    'Other'
  ];

  function exploreLayout(posts, pages) {
    app.innerHTML = `
      <section class="explore-heading">

        <p class="meta">THE MARGIN NOTES JOURNAL</p>

        <h1>Explore Stories</h1>

        <p>
          Ideas, experiences and perspectives from our community.
        </p>

      </section>

      <form class="row" id="explore-search">

        <input
          name="q"
          placeholder="Search stories..."
          value="${esc(q)}"
        >

        <button type="submit">Search</button>

      </form>

      <div class="category-filters">

        ${categories.map(c => `
          <button
            type="button"
            class="category-filter ${c === selectedCategory ? 'active' : ''}"
            data-category="${c}"
          >
            ${c}
          </button>
        `).join('')}

      </div>

      <section class="blog-list">

        ${
          posts.length
            ? posts.map(p => blogCard(p)).join('')
            : '<p>No stories found in this category.</p>'
        }

      </section>

      <div class="row explore-pagination">

        ${page > 1 ? '<button id="prev">Newer</button>' : ''}

        <span class="meta">
          Page ${page} of ${pages}
        </span>

        ${page < pages ? '<button id="next">Older</button>' : ''}

      </div>
    `;

    app.querySelector('#explore-search').onsubmit = e => {
      e.preventDefault();
      explore(1, e.target.q.value, selectedCategory).catch(showError);
    };

    app.querySelectorAll('.category-filter').forEach(button => {
      button.onclick = () => {
        explore(1, q, button.dataset.category).catch(showError);
      };
    });

    app.querySelector('#prev')?.addEventListener('click', () => {
      explore(page - 1, q, selectedCategory).catch(showError);
    });

    app.querySelector('#next')?.addEventListener('click', () => {
      explore(page + 1, q, selectedCategory).catch(showError);
    });
  }

  app.innerHTML = `
    <section class="explore-heading">
      <p class="meta">THE MARGIN NOTES JOURNAL</p>
      <h1>Explore Stories</h1>
      <p>Loading stories...</p>
    </section>
  `;

  const data = await api(
    `/posts?page=${page}&q=${encodeURIComponent(q)}&category=${encodeURIComponent(selectedCategory)}`
  );

  exploreLayout(data.posts, data.pages);
}


// -------------------- MY BLOGS --------------------

async function myBlogs() {
  if (!session) {
    location.hash = '#/login';
    return;
  }

  app.innerHTML = `
    <h1>My Blogs</h1>
    <p>Loading your blogs...</p>
  `;

  const data = await api('/my-posts');

  app.innerHTML = `
    <h1>My Blogs</h1>

    <p class="meta">
      Manage all the blogs you have published.
    </p>

    <p>
      <a class="btn" href="#/new">
        + Create New Blog
      </a>
    </p>

    <section class="blog-list">

      ${
        data.posts.length
          ? data.posts.map(p => blogCard(p, true)).join('')
          : `
            <p>You haven't written any blogs yet.</p>

            <a class="btn" href="#/new">
              Write Your First Blog
            </a>
          `
      }

    </section>
  `;

  attachDeleteEvents('#/my-blogs');
}


// -------------------- BLOG DETAIL --------------------

async function detail(id) {
  const p = await api(`/posts/${id}`);

  const mine = session && session.user.id === p.author_id;

  app.innerHTML = `
    <article class="blog-detail">

      <a
        href="#/explore"
        class="detail-back"
        aria-label="Back to Explore"
        title="Back to Explore"
      >
        ←
      </a>

      <h1>${esc(p.title)}</h1>

      ${meta(p)}

      <p class="category-tag">
        ${esc(p.category || 'Other')}
      </p>

      <div class="body">${esc(p.content)}</div>

      ${
        mine
          ? `
            <div class="row">

              <a class="btn" href="#/edit/${p.id}">
                Edit Blog
              </a>

              <button class="danger" id="del">
                Delete Blog
              </button>

            </div>
          `
          : ''
      }

      <p class="error" role="alert"></p>

    </article>
  `;

  const del = app.querySelector('#del');

  if (del) {
    del.onclick = () => deleteBlog(id, '#/my-blogs');
  }
}


// -------------------- CREATE AND EDIT BLOG --------------------

async function editor(id) {
  if (!session) {
    location.hash = '#/login';
    return;
  }

  const p = id
    ? await api(`/posts/${id}`)
    : {
        title: '',
        content: ''
      };

  if (id && p.author_id !== session.user.id) {
    app.innerHTML = `
      <p>You cannot edit someone else's blog.</p>
    `;
    return;
  }

  app.innerHTML = `
    <h1>${id ? 'Edit Blog' : 'Create New Blog'}</h1>

    <form id="blog-form">

      <label>
        Blog Title

        <input
          name="title"
          required
          minlength="3"
          maxlength="120"
          placeholder="Enter an interesting title"
          value="${esc(p.title)}"
        >
      </label>

      <label>
        Category

        <select name="category" required>

          ${[
            'Technology',
            'Education',
            'Lifestyle',
            'Personal',
            'Career',
            'Other'
          ].map(c => `
            <option
              value="${c}"
              ${c === (p.category || 'Other') ? 'selected' : ''}
            >
              ${c}
            </option>
          `).join('')}

        </select>
      </label>

      <label>
        Blog Content

        <textarea
          name="content"
          rows="14"
          required
          minlength="10"
          maxlength="20000"
          placeholder="Start writing your thoughts..."
        >${esc(p.content)}</textarea>
      </label>

      <p class="error" role="alert"></p>

      <div class="row">

        <button type="submit">
          ${id ? 'Save Changes' : 'Publish Blog'}
        </button>

        <a href="#/my-blogs">Cancel</a>

      </div>

    </form>
  `;

  app.querySelector('#blog-form').onsubmit = async e => {
    e.preventDefault();

    const f = e.target;
    const submitButton = f.querySelector('button[type="submit"]');

    submitButton.disabled = true;

    try {
      const saved = await api(
        id ? `/posts/${id}` : '/posts',
        id ? 'PUT' : 'POST',
        {
          title: f.title.value,
          content: f.content.value,
          category: f.category.value
        }
      );

      location.hash = `#/post/${saved.id}`;

    } catch (err) {
      showError(err);
      submitButton.disabled = false;
    }
  };
}


// -------------------- LOGIN AND REGISTER --------------------

function login() {
  let mode = 'login';

  function renderForm() {
    const isRegister = mode === 'register';

    app.innerHTML = `
      <h1>
        ${isRegister ? 'Create Your Account' : 'Welcome to Margin Notes'}
      </h1>

      <form id="auth-form">

        ${
          isRegister
            ? `
              <label>
                Full Name

                <input
                  name="fullName"
                  required
                  minlength="2"
                  maxlength="60"
                  autocomplete="name"
                  placeholder="Enter your full name"
                >
              </label>

              <label>
                Mobile Number

                <input
                  name="mobile"
                  type="tel"
                  required
                  pattern="[0-9]{10}"
                  maxlength="10"
                  autocomplete="tel"
                  placeholder="10-digit mobile number"
                >
              </label>
            `
            : ''
        }

        <label>
          Email Address

          <input
            name="username"
            type="email"
            required
            maxlength="100"
            autocomplete="email"
            placeholder="Enter your email"
          >
        </label>

        <label>
          Password

          <input
            name="password"
            type="password"
            required
            minlength="8"
            maxlength="100"
            autocomplete="${isRegister ? 'new-password' : 'current-password'}"
            placeholder="Enter your password"
          >
        </label>

        <p class="error" role="alert"></p>

        <div class="row">

          <button type="submit">
            ${isRegister ? 'Create Account' : 'Log in'}
          </button>

          <button type="button" id="switch-mode">
            ${isRegister ? 'Back to Log in' : 'Create Account'}
          </button>

        </div>

      </form>
    `;

    app.querySelector('#switch-mode').onclick = () => {
      mode = isRegister ? 'login' : 'register';
      renderForm();
    };

    // LOGIN AND REGISTER FORM SUBMISSION
    app.querySelector('#auth-form').onsubmit = async e => {
      e.preventDefault();

      const f = e.target;
      const submitButton = f.querySelector('button[type="submit"]');

      submitButton.disabled = true;
      submitButton.textContent = 'Please wait...';

      try {
        const body = {
          username: f.username.value.trim().toLowerCase(),
          password: f.password.value
        };

        if (isRegister) {
          body.fullName = f.fullName.value.trim();
          body.mobile = f.mobile.value.trim();
        }

        const result = await api(
          '/' + (isRegister ? 'register' : 'login'),
          'POST',
          body
        );

        setSession(result);
        location.hash = '#/';

      } catch (err) {
        const errorBox = app.querySelector('.error');

        if (errorBox) {
          errorBox.textContent = err.message;
        }

        submitButton.disabled = false;
        submitButton.textContent = isRegister
          ? 'Create Account'
          : 'Log in';
      }
    };
  }

  renderForm();
}


// -------------------- MY PROFILE --------------------

async function profile() {
  if (!session) {
    location.hash = '#/login';
    return;
  }

  app.innerHTML = `
    <section class="profile-page">
      <h1>My Profile</h1>
      <p class="meta">Loading your profile...</p>
    </section>
  `;

  let user;

  try {
    const data = await api('/me');
    user = data.user;

    session.user = user;
    localStorage.setItem('session', JSON.stringify(session));
    drawNav();

  } catch (error) {
    showError(error);
    return;
  }

  function renderProfile() {
    const initial = (
      user.fullName || user.username || 'U'
    ).charAt(0).toUpperCase();

    app.innerHTML = `
      <section class="profile-page">

        <div class="profile-header">

          <div class="profile-avatar profile-avatar-large">
            ${esc(initial)}
          </div>

          <div class="profile-name-row">

            <h1>${esc(user.fullName || 'Name not added')}</h1>

            <button
              type="button"
              id="edit-profile"
              class="profile-edit-btn"
              title="Edit Profile"
              aria-label="Edit Profile"
            >
              ✎
            </button>

          </div>

          <p class="meta">Margin Notes Member</p>

        </div>

        <div class="profile-details">

          <div class="profile-detail">
            <span>Full Name</span>
            <strong>${esc(user.fullName || 'Not added')}</strong>
          </div>

          <div class="profile-detail">
            <span>Email Address</span>
            <strong>${esc(user.username)}</strong>
          </div>

          <div class="profile-detail">
            <span>Mobile Number</span>
            <strong>${esc(user.mobile || 'Not added')}</strong>
          </div>

        </div>

        <div class="profile-actions">

          <button id="profile-logout" class="danger">
            Log Out
          </button>

          <a href="#/" class="btn">
            Back to Home
          </a>

        </div>

        <p class="error" role="alert"></p>

      </section>
    `;

    app.querySelector('#edit-profile').onclick = renderEditForm;

    app.querySelector('#profile-logout').onclick = async () => {
      if (!confirm('Are you sure you want to log out?')) {
        return;
      }

      await api('/logout', 'POST').catch(() => {});

      setSession(null);
      location.hash = '#/';
    };
  }

  function renderEditForm() {
    app.innerHTML = `
      <section class="profile-page">

        <h1>Edit Profile</h1>

        <p class="meta">
          Update your personal information.
        </p>

        <form id="edit-profile-form">

          <label>
            Full Name

            <input
              type="text"
              name="fullName"
              required
              minlength="2"
              maxlength="60"
              value="${esc(user.fullName || '')}"
              placeholder="Enter your full name"
            >
          </label>

          <label>
            Email Address

            <input
              type="email"
              value="${esc(user.username)}"
              readonly
              disabled
            >

            <small class="meta">
              Email address cannot be changed.
            </small>
          </label>

          <label>
            Mobile Number

            <input
              type="tel"
              name="mobile"
              required
              pattern="[0-9]{10}"
              maxlength="10"
              value="${esc(user.mobile || '')}"
              placeholder="Enter 10-digit mobile number"
            >
          </label>

          <p class="error" role="alert"></p>

          <div class="row">

            <button type="submit" id="save-profile">
              Save Changes
            </button>

            <button type="button" id="cancel-edit">
              Cancel
            </button>

          </div>

        </form>

      </section>
    `;

    app.querySelector('#cancel-edit').onclick = renderProfile;

    app.querySelector('#edit-profile-form').onsubmit = async e => {
      e.preventDefault();

      const form = e.target;
      const saveButton = app.querySelector('#save-profile');

      saveButton.disabled = true;
      saveButton.textContent = 'Saving...';

      try {
        const result = await api('/me', 'PUT', {
          fullName: form.fullName.value.trim(),
          mobile: form.mobile.value.trim()
        });

        user = result.user;

        session.user = user;
        localStorage.setItem('session', JSON.stringify(session));

        drawNav();
        renderProfile();

      } catch (error) {
        const errorBox = app.querySelector('.error');

        if (errorBox) {
          errorBox.textContent = error.message;
        }

        saveButton.disabled = false;
        saveButton.textContent = 'Save Changes';
      }
    };
  }

  renderProfile();
}


// -------------------- ERROR HANDLING --------------------

function showError(e) {
  const box = app.querySelector('.error');

  if (box) {
    box.textContent = e.message;
  } else {
    app.innerHTML = `
      <p class="error" role="alert">
        ${esc(e.message)}
      </p>

      <a href="#/">Back to Home</a>
    `;
  }
}


// -------------------- PAGE ROUTING --------------------

function route() {
  const parts = location.hash.slice(2).split('/');

  const page = parts[0] || '';
  const id = parts[1];

  const views = {
    '': () => home(),

    'explore': () => explore(),

    'my-blogs': () => myBlogs(),

    'post': () => detail(id),

    'edit': () => editor(id),

    'new': () => editor(),

    'login': () => login(),

    'profile': () => profile()
  };

  const view = views[page] || views[''];

  app.innerHTML = '<p>Loading...</p>';

  Promise.resolve(view()).catch(showError);
}


// -------------------- INITIALIZE APP --------------------

window.addEventListener('hashchange', route);

drawNav();
route();
