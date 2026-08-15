#!/usr/bin/env bash
# Devcontainer setup: everything the agents need to build and test Personal Space.
set -euo pipefail

echo "Installing DSH and agent-browser..."
npm install -g @deepseek-ai/dsh
dsh plugin --profile web add dshmarket
dsh plugin --profile web add @vectorize-io/hindsight-coding-agents

echo "Installing Chromium..."
# Chrome for Testing has no Linux ARM64 builds, so use Debian's chromium on all
# architectures; agent-browser finds it via AGENT_BROWSER_EXECUTABLE_PATH (containerEnv).
sudo apt-get update
sudo apt-get install -y chromium

echo "Adding the agent-browser skill for DSH..."
npx -y skills add vercel-labs/agent-browser -a universal -y

echo "Verifying the installs..."
agent-browser doctor
dsh web

echo "Setup complete."

