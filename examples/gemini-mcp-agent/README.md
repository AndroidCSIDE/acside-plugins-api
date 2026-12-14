# Gemini MCP Agent

A sample plugin with a Gemini chat view and optional tools from a stdio Model Context Protocol
server. The manifest declares the drawer view in this directory.

Enter a Gemini API key and model in the view before sending a message. The key stays in memory and
is not persisted. The view saves the selected model and MCP command locally. Leave the MCP command
blank for plain chat. Otherwise enter a server command and review its ACS terminal approval request
before it runs.
