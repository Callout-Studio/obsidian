# A screen for Obsidian, and a window manager for its second window. On GitHub and in Docker.
Xvfb "$DISPLAY" -screen 0 1600x1200x24 +extension GLX -noreset &
timeout 30 bash -c 'until [ -S "/tmp/.X11-unix/X${DISPLAY#:}" ]; do sleep 0.1; done' || exit 1
# Its own setup starts by deleting all the rules, so it gets one that does nothing.
herbstluftwm --autostart /usr/bin/true &
# A new window gets the keyboard, and is as large as Obsidian makes it.
timeout 30 bash -c 'until herbstclient rule focus=on floating=on 2>/dev/null; do sleep 0.1; done'
