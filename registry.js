// Complete Registry — ALL 10 Courses, 40 Levels, 1,850 Lessons (Hinglish + Simple English)
const LESSON_DATA = {
    "Python/Basic": {
        module: "Python - Basic",
        ext: "main.py",
        hi: typeof pythonBasic200Hi !== "undefined" ? pythonBasic200Hi : [],
        en: typeof pythonBasic200En !== "undefined" ? pythonBasic200En : [],
        ch: typeof pythonBasic200Ch !== "undefined" ? pythonBasic200Ch : []
    },
    "Python/Intermediate": {
        module: "Python - Intermediate",
        ext: "main.py",
        hi: typeof pythonInter200Hi !== "undefined" ? pythonInter200Hi : [],
        en: typeof pythonInter200En !== "undefined" ? pythonInter200En : [],
        ch: typeof pythonInter200Ch !== "undefined" ? pythonInter200Ch : []
    },
    "Python/Advanced": {
        module: "Python - Advanced",
        ext: "main.py",
        hi: typeof pythonAdv200Hi !== "undefined" ? pythonAdv200Hi : [],
        en: typeof pythonAdv200En !== "undefined" ? pythonAdv200En : [],
        ch: typeof pythonAdv200Ch !== "undefined" ? pythonAdv200Ch : []
    },
    "Python/Projects": {
        module: "Python - Projects",
        ext: "project.py",
        hi: typeof pythonProj200Hi !== "undefined" ? pythonProj200Hi : [],
        en: typeof pythonProj200En !== "undefined" ? pythonProj200En : [],
        ch: typeof pythonProj200Ch !== "undefined" ? pythonProj200Ch : []
    },
    "Java/Basic": {
        module: "Java - Basic",
        ext: "Main.java",
        hi: typeof javaBasic200Hi !== "undefined" ? javaBasic200Hi : [],
        en: typeof javaBasic200En !== "undefined" ? javaBasic200En : [],
        ch: typeof javaBasic200Ch !== "undefined" ? javaBasic200Ch : []
    },
    "Java/Intermediate": {
        module: "Java - Intermediate",
        ext: "Main.java",
        hi: typeof javaInter200Hi !== "undefined" ? javaInter200Hi : [],
        en: typeof javaInter200En !== "undefined" ? javaInter200En : [],
        ch: typeof javaInter200Ch !== "undefined" ? javaInter200Ch : []
    },
    "Java/Advanced": {
        module: "Java - Advanced",
        ext: "Main.java",
        hi: typeof javaAdv200Hi !== "undefined" ? javaAdv200Hi : [],
        en: typeof javaAdv200En !== "undefined" ? javaAdv200En : [],
        ch: typeof javaAdv200Ch !== "undefined" ? javaAdv200Ch : []
    },
    "Java/Projects": {
        module: "Java - Projects",
        ext: "Project.java",
        hi: typeof javaProj200Hi !== "undefined" ? javaProj200Hi : [],
        en: typeof javaProj200En !== "undefined" ? javaProj200En : [],
        ch: typeof javaProj200Ch !== "undefined" ? javaProj200Ch : []
    },
    "C#/Basic": {
        module: "C# - Basic",
        ext: "Program.cs",
        hi: typeof csharpBasicFullHi !== "undefined" ? csharpBasicFullHi : [],
        en: typeof csharpBasicFullEn !== "undefined" ? csharpBasicFullEn : [],
        ch: typeof csharpBasicFullCh !== "undefined" ? csharpBasicFullCh : []
    },
    "C#/Intermediate": {
        module: "C# - Intermediate",
        ext: "Program.cs",
        hi: typeof csharpIntermediateFullHi !== "undefined" ? csharpIntermediateFullHi : [],
        en: typeof csharpIntermediateFullEn !== "undefined" ? csharpIntermediateFullEn : [],
        ch: typeof csharpIntermediateFullCh !== "undefined" ? csharpIntermediateFullCh : []
    },
    "C#/Advanced": {
        module: "C# - Advanced",
        ext: "Program.cs",
        hi: typeof csharpAdvancedFullHi !== "undefined" ? csharpAdvancedFullHi : [],
        en: typeof csharpAdvancedFullEn !== "undefined" ? csharpAdvancedFullEn : [],
        ch: typeof csharpAdvancedFullCh !== "undefined" ? csharpAdvancedFullCh : []
    },
    "C#/Projects": {
        module: "C# - Projects",
        ext: "Project.cs",
        hi: typeof csharpProjectsFullHi !== "undefined" ? csharpProjectsFullHi : [],
        en: typeof csharpProjectsFullEn !== "undefined" ? csharpProjectsFullEn : [],
        ch: typeof csharpProjectsFullCh !== "undefined" ? csharpProjectsFullCh : []
    },
    "C++/Basic": {
        module: "C++ - Basic",
        ext: "main.cpp",
        hi: typeof cppBasicFullHi !== "undefined" ? cppBasicFullHi : [],
        en: typeof cppBasicFullEn !== "undefined" ? cppBasicFullEn : [],
        ch: typeof cppBasicFullCh !== "undefined" ? cppBasicFullCh : []
    },
    "C++/Intermediate": {
        module: "C++ - Intermediate",
        ext: "main.cpp",
        hi: typeof cppIntermediateFullHi !== "undefined" ? cppIntermediateFullHi : [],
        en: typeof cppIntermediateFullEn !== "undefined" ? cppIntermediateFullEn : [],
        ch: typeof cppIntermediateFullCh !== "undefined" ? cppIntermediateFullCh : []
    },
    "C++/Advanced": {
        module: "C++ - Advanced",
        ext: "main.cpp",
        hi: typeof cppAdvancedFullHi !== "undefined" ? cppAdvancedFullHi : [],
        en: typeof cppAdvancedFullEn !== "undefined" ? cppAdvancedFullEn : [],
        ch: typeof cppAdvancedFullCh !== "undefined" ? cppAdvancedFullCh : []
    },
    "C++/Projects": {
        module: "C++ - Projects",
        ext: "project.cpp",
        hi: typeof cppProjectsFullHi !== "undefined" ? cppProjectsFullHi : [],
        en: typeof cppProjectsFullEn !== "undefined" ? cppProjectsFullEn : [],
        ch: typeof cppProjectsFullCh !== "undefined" ? cppProjectsFullCh : []
    },
    "Kotlin/Basic": {
        module: "Kotlin - Basic",
        ext: "Main.kt",
        hi: typeof kotlinBasicFullHi !== "undefined" ? kotlinBasicFullHi : [],
        en: typeof kotlinBasicFullEn !== "undefined" ? kotlinBasicFullEn : [],
        ch: typeof kotlinBasicFullCh !== "undefined" ? kotlinBasicFullCh : []
    },
    "Kotlin/Intermediate": {
        module: "Kotlin - Intermediate",
        ext: "Main.kt",
        hi: typeof kotlinIntermediateFullHi !== "undefined" ? kotlinIntermediateFullHi : [],
        en: typeof kotlinIntermediateFullEn !== "undefined" ? kotlinIntermediateFullEn : [],
        ch: typeof kotlinIntermediateFullCh !== "undefined" ? kotlinIntermediateFullCh : []
    },
    "Kotlin/Advanced": {
        module: "Kotlin - Advanced",
        ext: "Main.kt",
        hi: typeof kotlinAdvancedFullHi !== "undefined" ? kotlinAdvancedFullHi : [],
        en: typeof kotlinAdvancedFullEn !== "undefined" ? kotlinAdvancedFullEn : [],
        ch: typeof kotlinAdvancedFullCh !== "undefined" ? kotlinAdvancedFullCh : []
    },
    "Kotlin/Projects": {
        module: "Kotlin - Projects",
        ext: "Project.kt",
        hi: typeof kotlinProjectsFullHi !== "undefined" ? kotlinProjectsFullHi : [],
        en: typeof kotlinProjectsFullEn !== "undefined" ? kotlinProjectsFullEn : [],
        ch: typeof kotlinProjectsFullCh !== "undefined" ? kotlinProjectsFullCh : []
    },
    "Linux OS/Basic": {
        module: "Linux OS - Basic",
        ext: "commands.sh",
        hi: typeof linuxBasicFullHi !== "undefined" ? linuxBasicFullHi : [],
        en: typeof linuxBasicFullEn !== "undefined" ? linuxBasicFullEn : [],
        ch: typeof linuxBasicFullCh !== "undefined" ? linuxBasicFullCh : []
    },
    "Linux OS/Intermediate": {
        module: "Linux OS - Intermediate",
        ext: "commands.sh",
        hi: typeof linuxIntermediateFullHi !== "undefined" ? linuxIntermediateFullHi : [],
        en: typeof linuxIntermediateFullEn !== "undefined" ? linuxIntermediateFullEn : [],
        ch: typeof linuxIntermediateFullCh !== "undefined" ? linuxIntermediateFullCh : []
    },
    "Linux OS/Advanced": {
        module: "Linux OS - Advanced",
        ext: "commands.sh",
        hi: typeof linuxAdvancedFullHi !== "undefined" ? linuxAdvancedFullHi : [],
        en: typeof linuxAdvancedFullEn !== "undefined" ? linuxAdvancedFullEn : [],
        ch: typeof linuxAdvancedFullCh !== "undefined" ? linuxAdvancedFullCh : []
    },
    "Linux OS/Projects": {
        module: "Linux OS - Projects",
        ext: "project.sh",
        hi: typeof linuxProjectsFullHi !== "undefined" ? linuxProjectsFullHi : [],
        en: typeof linuxProjectsFullEn !== "undefined" ? linuxProjectsFullEn : [],
        ch: typeof linuxProjectsFullCh !== "undefined" ? linuxProjectsFullCh : []
    },
    "Shell Programming/Basic": {
        module: "Shell Programming - Basic",
        ext: "script.sh",
        hi: typeof shellBasicFullHi !== "undefined" ? shellBasicFullHi : [],
        en: typeof shellBasicFullEn !== "undefined" ? shellBasicFullEn : [],
        ch: typeof shellBasicFullCh !== "undefined" ? shellBasicFullCh : []
    },
    "Shell Programming/Intermediate": {
        module: "Shell Programming - Intermediate",
        ext: "script.sh",
        hi: typeof shellIntermediateFullHi !== "undefined" ? shellIntermediateFullHi : [],
        en: typeof shellIntermediateFullEn !== "undefined" ? shellIntermediateFullEn : [],
        ch: typeof shellIntermediateFullCh !== "undefined" ? shellIntermediateFullCh : []
    },
    "Shell Programming/Advanced": {
        module: "Shell Programming - Advanced",
        ext: "script.sh",
        hi: typeof shellAdvancedFullHi !== "undefined" ? shellAdvancedFullHi : [],
        en: typeof shellAdvancedFullEn !== "undefined" ? shellAdvancedFullEn : [],
        ch: typeof shellAdvancedFullCh !== "undefined" ? shellAdvancedFullCh : []
    },
    "Shell Programming/Projects": {
        module: "Shell Programming - Projects",
        ext: "automation.sh",
        hi: typeof shellProjectsFullHi !== "undefined" ? shellProjectsFullHi : [],
        en: typeof shellProjectsFullEn !== "undefined" ? shellProjectsFullEn : [],
        ch: typeof shellProjectsFullCh !== "undefined" ? shellProjectsFullCh : []
    },
    "Termux & ADB/Basic": {
        module: "Termux & ADB - Basic",
        ext: "termux.sh",
        hi: typeof termuxBasicFullHi !== "undefined" ? termuxBasicFullHi : [],
        en: typeof termuxBasicFullEn !== "undefined" ? termuxBasicFullEn : [],
        ch: typeof termuxBasicFullCh !== "undefined" ? termuxBasicFullCh : []
    },
    "Termux & ADB/Intermediate": {
        module: "Termux & ADB - Intermediate",
        ext: "termux.sh",
        hi: typeof termuxIntermediateFullHi !== "undefined" ? termuxIntermediateFullHi : [],
        en: typeof termuxIntermediateFullEn !== "undefined" ? termuxIntermediateFullEn : [],
        ch: typeof termuxIntermediateFullCh !== "undefined" ? termuxIntermediateFullCh : []
    },
    "Termux & ADB/Advanced": {
        module: "Termux & ADB - Advanced",
        ext: "termux.sh",
        hi: typeof termuxAdvancedFullHi !== "undefined" ? termuxAdvancedFullHi : [],
        en: typeof termuxAdvancedFullEn !== "undefined" ? termuxAdvancedFullEn : [],
        ch: typeof termuxAdvancedFullCh !== "undefined" ? termuxAdvancedFullCh : []
    },
    "Termux & ADB/Projects": {
        module: "Termux & ADB - Projects",
        ext: "lab.sh",
        hi: typeof termuxProjectsFullHi !== "undefined" ? termuxProjectsFullHi : [],
        en: typeof termuxProjectsFullEn !== "undefined" ? termuxProjectsFullEn : [],
        ch: typeof termuxProjectsFullCh !== "undefined" ? termuxProjectsFullCh : []
    },
    "Computer Networking/Basic": {
        module: "Computer Networking - Basic",
        ext: "network.txt",
        hi: typeof networkingBasicFullHi !== "undefined" ? networkingBasicFullHi : [],
        en: typeof networkingBasicFullEn !== "undefined" ? networkingBasicFullEn : [],
        ch: typeof networkingBasicFullCh !== "undefined" ? networkingBasicFullCh : []
    },
    "Computer Networking/Intermediate": {
        module: "Computer Networking - Intermediate",
        ext: "network.txt",
        hi: typeof networkingIntermediateFullHi !== "undefined" ? networkingIntermediateFullHi : [],
        en: typeof networkingIntermediateFullEn !== "undefined" ? networkingIntermediateFullEn : [],
        ch: typeof networkingIntermediateFullCh !== "undefined" ? networkingIntermediateFullCh : []
    },
    "Computer Networking/Advanced": {
        module: "Computer Networking - Advanced",
        ext: "network.txt",
        hi: typeof networkingAdvancedFullHi !== "undefined" ? networkingAdvancedFullHi : [],
        en: typeof networkingAdvancedFullEn !== "undefined" ? networkingAdvancedFullEn : [],
        ch: typeof networkingAdvancedFullCh !== "undefined" ? networkingAdvancedFullCh : []
    },
    "Computer Networking/Projects": {
        module: "Computer Networking - Projects",
        ext: "design.txt",
        hi: typeof networkingProjectsFullHi !== "undefined" ? networkingProjectsFullHi : [],
        en: typeof networkingProjectsFullEn !== "undefined" ? networkingProjectsFullEn : [],
        ch: typeof networkingProjectsFullCh !== "undefined" ? networkingProjectsFullCh : []
    },
    "IP & Routers/Basic": {
        module: "IP & Routers - Basic",
        ext: "ip_lab.txt",
        hi: typeof iprouterBasicFullHi !== "undefined" ? iprouterBasicFullHi : [],
        en: typeof iprouterBasicFullEn !== "undefined" ? iprouterBasicFullEn : [],
        ch: typeof iprouterBasicFullCh !== "undefined" ? iprouterBasicFullCh : []
    },
    "IP & Routers/Intermediate": {
        module: "IP & Routers - Intermediate",
        ext: "ip_lab.txt",
        hi: typeof iprouterIntermediateFullHi !== "undefined" ? iprouterIntermediateFullHi : [],
        en: typeof iprouterIntermediateFullEn !== "undefined" ? iprouterIntermediateFullEn : [],
        ch: typeof iprouterIntermediateFullCh !== "undefined" ? iprouterIntermediateFullCh : []
    },
    "IP & Routers/Advanced": {
        module: "IP & Routers - Advanced",
        ext: "ip_lab.txt",
        hi: typeof iprouterAdvancedFullHi !== "undefined" ? iprouterAdvancedFullHi : [],
        en: typeof iprouterAdvancedFullEn !== "undefined" ? iprouterAdvancedFullEn : [],
        ch: typeof iprouterAdvancedFullCh !== "undefined" ? iprouterAdvancedFullCh : []
    },
    "IP & Routers/Projects": {
        module: "IP & Routers - Projects",
        ext: "router_lab.txt",
        hi: typeof iprouterProjectsFullHi !== "undefined" ? iprouterProjectsFullHi : [],
        en: typeof iprouterProjectsFullEn !== "undefined" ? iprouterProjectsFullEn : [],
        ch: typeof iprouterProjectsFullCh !== "undefined" ? iprouterProjectsFullCh : []
    }
};
