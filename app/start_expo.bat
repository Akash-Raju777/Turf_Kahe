@echo off
cd "C:\Colag\Tuff-main\Tuff-main\Tuff-main\app"
npx expo start --no-interactive > output.txt 2>&1
type output.txt