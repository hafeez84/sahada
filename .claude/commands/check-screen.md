Visually check the screen named: $ARGUMENTS

1. Make sure the app is running in the simulator and navigate to the $ARGUMENTS screen (use mock data if the backend is not ready).
2. Run `scripts/shot.sh $ARGUMENTS ios` (use `android` if only the Android emulator is running).
3. Open both images it prints: the design (`design/screens/$ARGUMENTS.png`) and the app screenshot.
4. List every visible difference: layout, spacing, sizes, colors, fonts, icons, copy, missing or extra elements. Use `design/html/$ARGUMENTS.html` for exact values.
5. Fix the differences in code (tokens and shared components first, screen-specific code second).
6. Repeat steps 2–5 until the only remaining differences are platform ones (status bar, safe areas, system fonts in native controls). Max 3 rounds, then report what is left.
7. Finish with a short report: fixed items, remaining differences and why.
