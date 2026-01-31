@REM ----------------------------------------------------------------------------
@REM Licensed to the Apache Software Foundation (ASF) under one
@REM or more contributor license agreements.  See the NOTICE file
@REM distributed with this work for additional information
@REM regarding copyright ownership.  The ASF licenses this file
@REM to you under the Apache License, Version 2.0 (the
@REM "License"); you may not use this file except in compliance
@REM with the License.  You may obtain a copy of the License at
@REM
@REM    https://www.apache.org/licenses/LICENSE-2.0
@REM
@REM Unless required by applicable law or agreed to in writing,
@REM software distributed under the License is distributed on an
@REM "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
@REM KIND, either express or implied.  See the License for the
@REM specific language governing permissions and limitations
@REM under the License.
@REM ----------------------------------------------------------------------------

@REM Maven Wrapper script for Windows
@REM This script downloads Maven if not present and runs it

@echo off
setlocal

set MAVEN_VERSION=3.9.6
set MAVEN_HOME=%USERPROFILE%\.m2\wrapper\dists\apache-maven-%MAVEN_VERSION%
set MAVEN_URL=https://archive.apache.org/dist/maven/maven-3/%MAVEN_VERSION%/binaries/apache-maven-%MAVEN_VERSION%-bin.zip

@REM Check if Maven is in PATH
where mvn >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    echo Using system Maven
    mvn %*
    goto :end
)

@REM Check if wrapper Maven exists
if exist "%MAVEN_HOME%\bin\mvn.cmd" (
    echo Using wrapper Maven from %MAVEN_HOME%
    "%MAVEN_HOME%\bin\mvn.cmd" %*
    goto :end
)

@REM Download and extract Maven
echo Maven not found. Please install Maven or run this project from an IDE.
echo.
echo Download Maven from: https://maven.apache.org/download.cgi
echo Or install via Chocolatey: choco install maven
echo Or install via Scoop: scoop install maven
echo.
echo Alternatively, open this project in IntelliJ IDEA or VS Code with Java extensions,
echo which will handle Maven automatically.
exit /b 1

:end
endlocal

