# ChatGPT Web

This sample adds a drawer tab that opens `https://chatgpt.com`.

## Install

Package this folder with the ACS plugin packager. Install the plugin in ACS and enable **ChatGPT Web** in the Plugins screen. Open a project, open the editor drawer, and select **ChatGPT**.

The declared drawer entry is `ui/index.html`. The WebView follows its redirect to ChatGPT. Plugin views can navigate over HTTP and HTTPS. The ACS host bridge is available only on the local plugin page.

## Sign-in note

The page may load, but embedded WebView sign-in is not guaranteed. OpenAI's Android sign-in guidance recommends Chrome or Brave for completing sign-in. If ChatGPT asks to open a supported browser or sign-in fails, use the ChatGPT app or open ChatGPT in Chrome or Brave.

This sample does not call the OpenAI API and does not store or handle ChatGPT credentials.
