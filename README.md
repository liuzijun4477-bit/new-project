# TaskPilot AI

TaskPilot AI is a polished, local-first productivity dashboard for planning tasks, tracking progress, and turning large goals into actionable steps.

> **Local assistant notice:** The initial assistant uses clearly labeled local planning templates. It does not call an AI model or pretend to use a real AI service.

## Features

- Dashboard with task totals, completion progress, daily goals, and motivation
- Create, edit, delete, search, and filter tasks
- Low, medium, and high priority levels
- Optional due dates and overdue indicators
- Completion tracking and weekly analytics
- Template-powered goal planning that can add steps directly to tasks
- LocalStorage persistence
- Responsive sidebar and mobile navigation
- Accessible controls, dialogs, labels, and reduced-motion support
- Settings and open-source About views

## Run locally

TaskPilot AI is a dependency-free static web application.

```bash
git clone https://github.com/liuzijun4477-bit/new-project.git
cd new-project
python3 -m http.server 4173
```

Open `http://localhost:4173` in a browser.

You can also open `index.html` directly, though a local server is recommended for consistent browser behavior.

## Deploy with GitHub Pages

1. Push the project to the repository's default branch.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Choose the default branch and `/ (root)`, then save.

The site does not require a build step or external service.

## Screenshots

Add screenshots of the dashboard, tasks, assistant, and analytics views here:

- `screenshots/dashboard.png`
- `screenshots/tasks.png`
- `screenshots/assistant.png`
- `screenshots/analytics.png`

## Data and privacy

Tasks and preferences are stored only in the browser with `localStorage`. No account, API key, tracking service, or backend is required. Clearing browser site data removes the saved workspace.

## Future AI integration

The planning engine is isolated inside `app.js` and can later be replaced or extended with a provider adapter while retaining the existing UI and task-creation flow.

## Contributing

Contributions are welcome.

1. Fork the repository.
2. Create a descriptive feature branch.
3. Make focused changes and test on desktop and mobile widths.
4. Ensure user-entered content remains escaped and that no personal data or secrets are committed.
5. Open a pull request with a clear description and screenshots for UI changes.

Please keep the project dependency-free unless a new dependency provides clear value.

## License

This project is available under the [MIT License](LICENSE).

## Creator

Created by [liuzijun4477-bit](https://github.com/liuzijun4477-bit).
