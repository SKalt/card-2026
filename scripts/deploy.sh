#!/bin/bash
# prep work: created a git worktree in ./build, added a dummy commit, pushed it
# to origin
set -xeuo pipefail

build_branch=build
build_dir=build
branch_exists() {  grep -q "$1" <(git --no-pager branch -l); }

args=(-f)
if ! branch_exists $build_branch; then
   args+=(-b dist)
fi

rm -rf $build_dir
git worktree add "${args[@]}" $build_dir $build_branch
_git="$(cat $build_dir/.git)"
pnpm build
echo "$_git" > $build_dir/.git
cd $build_dir
git add .
git commit -m "chore: deploy"
git push
cd ..
git worktree remove -f $build_dir
