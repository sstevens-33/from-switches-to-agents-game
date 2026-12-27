# Runs every check. Unit tests run beside the build; the browser tests need the finished build.
npm test &
unit=$!
npm run build && npm run e2e
rest=$?
wait $unit && exit $rest
