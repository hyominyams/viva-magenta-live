#!/bin/sh
# Installs the "Live Slide" PowerPoint add-in for this Mac user. Quit PowerPoint first.
DIR="$HOME/Library/Containers/com.microsoft.Powerpoint/Data/Documents/wef"
mkdir -p "$DIR" && cp "$(dirname "$0")/manifest.xml" "$DIR/bc76274f-33ad-4740-beb2-c0a3029a7fd2.manifest.xml" \
  && echo 'Installed "Live Slide". Open PowerPoint again to see the live slides.'
