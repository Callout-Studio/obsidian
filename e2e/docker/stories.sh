# What the container does: a screen, the stories, and the pictures of what failed out to the computer.
bash e2e/docker/screen.sh || exit 1
npm --prefix e2e test -- "$@"
result=$?
[ -d e2e/.screens ] && cp -r e2e/.screens/. /screens/
exit $result
