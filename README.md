# StreamDock Google Calendar Plugin

A StreamDock plugin to display your daily Google Calendar events and Google Tasks count directly on your customized key.

## Features
- **Real-time Count**: Displays the total number of events and tasks for the current day.
- **Smart Event Filtering**: Automatically excludes events that have already ended (based on their end time). All-day events and events without specific times are always counted.
- **Event Alert Animation**: When enabled, displays a dramatic pulsing effect when events/tasks start:
  - Alternates between **red background** and **complete fade out** every 500ms
  - Lasts for 5 minutes from event start time
  - Automatically cancels if event is deleted during alert
- **Birthday Detection**: Automatically detects birthdays (from "Birthdays" calendar or events with "Birthday"/"Aniversário" in the title) and highlights the event count in **red**.
- **Task Integration**: Counts tasks due today or overdue from all your Google Task lists.
- **OAuth2 Authentication**: Secure login via Google without storing passwords.
- **Customizable Refresh**: Set how often the plugin updates data (default: 60s).

## Prerequisites (Google Cloud Setup)
To use this plugin, you need your own Google Cloud Client ID and Secret.

1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project.
3. Enable the following APIs:
    - **Google Calendar API**
    - **Google Tasks API**
4. Go to **APIs & Services > Credentials**.
5. Click **Create Credentials > OAuth client ID**.
6. Select **Web application**.
7. Add `https://google.com` to the **Authorized redirect URIs**.
8. Copy your **Client ID** and **Client Secret**.

## Installation
1. Download the latest release.
2. Unzip the folder into your StreamDock plugins directory:
   - **Windows**: `%AppData%\HotSpot\StreamDock\plugins\`
3. Restart StreamDock.

## Configuration
1. Drag the "Google Calendar" action to a button.
2. Click the button to open the settings.
3. Enter your **Client ID** and **Client Secret**.
4. Click **Generate Login Link**.
5. Copy the URL and open it in your browser.
6. Authorize the app and copy the code from the address bar (it will look like `code=4/0A...`).
7. Paste the code into the **Authorization Code** field in StreamDock.
8. Click **Connect Plugin**.

## Usage
- **Left Number (Green)**: tasks due today or overdue.
- **Right Number (Blue)**: events scheduled for today.
- **Right Number (Red)**: events for today, indicating at least one birthday is present.

## License
This source is source-available, not open source. Do not distribute or sell this plugin.
