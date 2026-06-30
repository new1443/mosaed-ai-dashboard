import React, { useState, useEffect, useRef } from "react";
import {
  Github,
  Globe,
  Database,
  Terminal,
  Send,
  Sparkles,
  Layers,
  Plus,
  RefreshCw,
  Play,
  CheckCircle2,
  AlertCircle,
  Download,
  Info,
  ExternalLink,
  Cpu,
  Bookmark,
  Share2
} from "lucide-react";
import {
  ChatMessage,
  GitHubRepo,
  NetlifyDeploy,
  DbStatus,
  DbQueryResult
} from "./types";

export default function App() {
  // Navigation & UI States
  const [activeTab, setActiveTab] = useState<"github" | "netlify" | "database" | "pwa">("github");
  
  // Gemini Chat states
  const [chatInput, setChatInput] = useState("");
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "model",
      text: "مرحباً بك! أنا مساعدك البرمجي الذكي المخصص لـ GitHub و Netlify وقواعد البيانات. كيف يمكنني مساعدتك اليوم في إدارة مشاريعك أو تهيئة البيئة السحابية؟",
      timestamp: new Date().toLocaleTimeString("ar-EG", { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // GitHub States
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [newRepoName, setNewRepoName] = useState("");
  const [newRepoDesc, setNewRepoDesc] = useState("");
  const [newRepoLang, setNewRepoLang] = useState("TypeScript");
  const [isAddingRepo, setIsAddingRepo] = useState(false);

  // Netlify States
  const [deploys, setDeploys] = useState<NetlifyDeploy[]>([]);
  const [isTriggeringDeploy, setIsTriggeringDeploy] = useState(false);
  const [netlifyStatusMessage, setNetlifyStatusMessage] = useState("");

  // Database States
  const [dbStatus, setDbStatus] = useState<DbStatus | null>(null);
  const [dbQuery, setDbQuery] = useState("SELECT * FROM users;");
  const [dbQueryResult, setDbQueryResult] = useState<DbQueryResult | null>(null);
  const [isExecutingDbQuery, setIsExecutingDbQuery] = useState(false);

  // PWA states
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isPwaInstalled, setIsPwaInstalled] = useState(false);

  // Quick Chat Prompts
  const quickPrompts = [
    { title: "ربط Netlify", text: "كيف يمكنني ربط قاعدة بيانات سحابية بتطبيق مستضاف على Netlify؟" },
    { title: "أوامر Git", text: "أريد أهم أوامر git لمزامنة التغييرات بأمان مع GitHub." },
    { title: "تفعيل PWA", text: "ما هي المتطلبات الأساسية لجعل لوحة التحكم هذه قابلة للتثبيت بالكامل؟" }
  ];

  // System instructions for Gemini
  const systemInstruction = 
    "أنت مساعد برمجيات ومستشار تقني ذكي للغاية يدعى 'مساعد AI'. " +
    "تتخصص في حل مشاكل المطورين، تهيئة خطوط الإنتاج المستمر (CI/CD) على Netlify و GitHub، وكتابة استعلامات قواعد البيانات الفعالة SQL. " +
    "أجب دائماً باللغة العربية بأسلوب احترافي متميز ومريح للمطور، واستخدم تنسيق Markdown لعرض الأكواد البرمجية.";

  // Fetch initial data
  useEffect(() => {
    fetchGitHubRepos();
    fetchNetlifyDeploys();
    fetchDatabaseStatus();

    // Listen for PWA install event
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    });

    window.addEventListener("appinstalled", () => {
      setIsPwaInstalled(true);
      setDeferredPrompt(null);
    });
  }, []);

  // Scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, isChatLoading]);

  // --- API Integrations ---

  // Chat with Gemini
  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText || chatInput;
    if (!textToSend.trim()) return;

    if (!customText) setChatInput("");

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      text: textToSend,
      timestamp: new Date().toLocaleTimeString("ar-EG", { hour: '2-digit', minute: '2-digit' })
    };

    setChatHistory(prev => [...prev, userMsg]);
    setIsChatLoading(true);

    try {
      const response = await fetch("/api/gemini/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: textToSend, systemInstruction })
      });

      const data = await response.json();
      if (response.ok) {
        setChatHistory(prev => [...prev, {
          id: `model-${Date.now()}`,
          role: "model",
          text: data.text,
          timestamp: new Date().toLocaleTimeString("ar-EG", { hour: '2-digit', minute: '2-digit' })
        }]);
      } else {
        throw new Error(data.error || "خطأ غير معروف");
      }
    } catch (err: any) {
      setChatHistory(prev => [...prev, {
        id: `err-${Date.now()}`,
        role: "model",
        text: `⚠️ عذراً، حدث خطأ أثناء الاتصال بالخادم الذكي: ${err.message}. يرجى التحقق من تهيئة مفتاح API في Secrets.`,
        timestamp: new Date().toLocaleTimeString("ar-EG", { hour: '2-digit', minute: '2-digit' })
      }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  // GitHub: Fetch Repos
  const fetchGitHubRepos = async () => {
    try {
      const res = await fetch("/api/github/repos");
      const data = await res.json();
      setRepos(data);
    } catch (err) {
      console.error("Error fetching repos:", err);
    }
  };

  // GitHub: Add Repo
  const handleAddRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRepoName.trim()) return;

    setIsAddingRepo(true);
    try {
      const res = await fetch("/api/github/repos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newRepoName,
          description: newRepoDesc,
          language: newRepoLang
        })
      });
      if (res.ok) {
        const created = await res.json();
        setRepos(prev => [created, ...prev]);
        setNewRepoName("");
        setNewRepoDesc("");
        // Ask assistant to briefly congratulate
        handleSendMessage(`لقد أنشأت للتو مستودعاً جديداً باسم ${newRepoName} بلغة ${newRepoLang}. هل يمكنك تهنئتي وإعطائي نصيحة سريعة حول تنظيم هذا المشروع؟`);
      }
    } catch (err) {
      console.error("Error adding repo:", err);
    } finally {
      setIsAddingRepo(false);
    }
  };

  // Netlify: Fetch Deploys
  const fetchNetlifyDeploys = async () => {
    try {
      const res = await fetch("/api/netlify/deploys");
      const data = await res.json();
      setDeploys(data);
    } catch (err) {
      console.error("Error fetching Netlify deploys:", err);
    }
  };

  // Netlify: Trigger Deploy Build
  const handleTriggerDeploy = async () => {
    setIsTriggeringDeploy(true);
    setNetlifyStatusMessage("جاري إطلاق خط بناء وتحديث السيرفر على Netlify...");
    try {
      const res = await fetch("/api/netlify/trigger-build", { method: "POST" });
      const data = await res.json();
      setNetlifyStatusMessage(data.message);
      fetchNetlifyDeploys();
      
      // Periodically refresh deploys to see status change
      const interval = setInterval(() => {
        fetchNetlifyDeploys();
      }, 3000);
      
      setTimeout(() => {
        clearInterval(interval);
      }, 10000);

    } catch (err) {
      setNetlifyStatusMessage("فشل إطلاق البناء السحابي.");
    } finally {
      setIsTriggeringDeploy(false);
    }
  };

  // Database: Fetch Status & Records
  const fetchDatabaseStatus = async () => {
    try {
      const res = await fetch("/api/db/status");
      const data = await res.json();
      setDbStatus(data);
    } catch (err) {
      console.error("Error fetching DB status:", err);
    }
  };

  // Database: Execute Query
  const handleExecuteQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dbQuery.trim()) return;

    setIsExecutingDbQuery(true);
    setDbQueryResult(null);
    try {
      const res = await fetch("/api/db/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: dbQuery })
      });
      const data = await res.json();
      if (res.ok) {
        setDbQueryResult(data);
        fetchDatabaseStatus(); // update table size
      } else {
        setDbQueryResult({ success: false, message: data.error || "فشل تنفيذ الاستعلام" });
      }
    } catch (err: any) {
      setDbQueryResult({ success: false, message: `خطأ تقني: ${err.message}` });
    } finally {
      setIsExecutingDbQuery(false);
    }
  };

  // Trigger browser PWA installation
  const handlePwaInstall = async () => {
    if (!deferredPrompt) {
      alert("تطبيق الويب مثبت بالفعل أو متصفحك لا يدعم التنزيل المباشر حالياً كأداة PWA مستقلة. يمكنك استخدام زر 'إضافة للشاشة الرئيسية' من إعدادات المتصفح.");
      return;
    }
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setIsPwaInstalled(true);
    }
    setDeferredPrompt(null);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans" id="app_root">
      {/* Upper Navigation Header */}
      <header className="border-b border-zinc-800 bg-zinc-900/80 backdrop-blur sticky top-0 z-50 px-4 py-3 sm:px-6" id="app_header">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-zinc-950 font-bold shadow-lg shadow-teal-500/10">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
                مساعد AI الذكي
              </h1>
              <p className="text-xs text-zinc-400">لوحة تحكم وتطوير موحدة • GitHub & Netlify & PostgreSQL</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Install App Button */}
            <button
              onClick={handlePwaInstall}
              id="install_pwa_btn"
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-300 ${
                isPwaInstalled 
                  ? "bg-zinc-800 text-emerald-400 border border-emerald-500/20" 
                  : "bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-md shadow-emerald-500/10 cursor-pointer"
              }`}
            >
              <Download className="h-4 w-4" />
              <span>{isPwaInstalled ? "مثبت بنجاح ✓" : "تنزيل التطبيق (PWA)"}</span>
            </button>

            <span className="h-5 w-[1px] bg-zinc-800 hidden sm:inline"></span>

            <div className="flex items-center gap-2 bg-zinc-800/60 px-3 py-1 rounded-lg border border-zinc-700/50 text-xs text-zinc-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>قاعدة البيانات متصلة</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-grow max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col lg:flex-row gap-6" id="app_main">
        
        {/* Left Side: Dynamic Chat Assistant (Gemini powered) */}
        <div className="w-full lg:w-[450px] shrink-0 flex flex-col bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl" id="ai_assistant_panel">
          <div className="p-4 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                <Cpu className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-zinc-200">الاستشاري البرمجي</h2>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-zinc-400">مدعوم بـ Gemini 3.5 Flash</span>
                </div>
              </div>
            </div>
            <button 
              onClick={() => {
                setChatHistory([{
                  id: "welcome",
                  role: "model",
                  text: "تم تصفير المحادثة بالكامل! كيف يمكنني مساعدتك الآن؟",
                  timestamp: new Date().toLocaleTimeString("ar-EG", { hour: '2-digit', minute: '2-digit' })
                }]);
              }}
              className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              تصفير الدردشة
            </button>
          </div>

          {/* Quick suggestions */}
          <div className="px-4 py-2 bg-zinc-950/40 border-b border-zinc-800 flex gap-2 overflow-x-auto scrollbar-none" id="quick_prompts">
            {quickPrompts.map((p, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(p.text)}
                className="text-[11px] text-zinc-300 hover:text-emerald-400 bg-zinc-900 border border-zinc-800 hover:border-emerald-500/30 whitespace-nowrap px-2.5 py-1 rounded-full transition-all shrink-0"
              >
                + {p.title}
              </button>
            ))}
          </div>

          {/* Chat Messages Log */}
          <div className="flex-grow p-4 space-y-4 overflow-y-auto max-h-[480px] min-h-[350px] bg-zinc-900/30" id="chat_messages_container">
            {chatHistory.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col max-w-[85%] ${msg.role === "user" ? "mr-auto items-end" : "ml-auto items-start"}`}
              >
                <div
                  className={`px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                    msg.role === "user"
                      ? "bg-emerald-500 text-zinc-950 font-medium rounded-tr-none"
                      : "bg-zinc-800 text-zinc-100 rounded-tl-none border border-zinc-700/40"
                  }`}
                  style={{ whiteSpace: "pre-wrap" }}
                >
                  {msg.text}
                </div>
                <span className="text-[9px] text-zinc-500 mt-1 px-1">
                  {msg.timestamp}
                </span>
              </div>
            ))}
            {isChatLoading && (
              <div className="flex items-center gap-2 text-xs text-zinc-400 ml-auto bg-zinc-800/40 px-3.5 py-2.5 rounded-2xl border border-zinc-800 animate-pulse">
                <RefreshCw className="h-3 w-3 animate-spin text-emerald-400" />
                <span>جاري معالجة السؤال برمجياً...</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Chat Input Bar */}
          <div className="p-3 bg-zinc-900 border-t border-zinc-800">
            <div className="relative flex items-center">
              <input
                type="text"
                placeholder="اسألني عن قواعد البيانات، استعلامات SQL، أو كيفية نشر تطبيقك..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:outline-none rounded-xl py-2.5 pl-12 pr-4 text-xs placeholder:text-zinc-500 text-zinc-100"
              />
              <button
                onClick={() => handleSendMessage()}
                disabled={isChatLoading || !chatInput.trim()}
                className="absolute left-1.5 h-8 w-8 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 flex items-center justify-center transition-colors disabled:opacity-40 disabled:hover:bg-emerald-500 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="text-[10px] text-zinc-500 text-center mt-2">
              اضغط على زر الإرسال أو Enter لإرسال الطلب.
            </p>
          </div>
        </div>

        {/* Right Side: Interactive Services Dashboard */}
        <div className="flex-grow flex flex-col bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl" id="services_panel">
          
          {/* Dashboard Navigation Tabs */}
          <div className="flex border-b border-zinc-800 bg-zinc-950/60 p-1" id="tab_navigation">
            <button
              onClick={() => setActiveTab("github")}
              className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold rounded-lg transition-all ${
                activeTab === "github"
                  ? "bg-zinc-900 text-emerald-400 shadow-sm border border-zinc-800"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Github className="h-4 w-4" />
              <span>مستودعات GitHub</span>
            </button>
            <button
              onClick={() => setActiveTab("netlify")}
              className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold rounded-lg transition-all ${
                activeTab === "netlify"
                  ? "bg-zinc-900 text-emerald-400 shadow-sm border border-zinc-800"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Globe className="h-4 w-4" />
              <span>مواقع Netlify</span>
            </button>
            <button
              onClick={() => setActiveTab("database")}
              className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold rounded-lg transition-all ${
                activeTab === "database"
                  ? "bg-zinc-900 text-emerald-400 shadow-sm border border-zinc-800"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Database className="h-4 w-4" />
              <span>قاعدة البيانات</span>
            </button>
            <button
              onClick={() => setActiveTab("pwa")}
              className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold rounded-lg transition-all ${
                activeTab === "pwa"
                  ? "bg-zinc-900 text-emerald-400 shadow-sm border border-zinc-800"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Download className="h-4 w-4" />
              <span>تنزيل PWA</span>
            </button>
          </div>

          {/* Tab Contents */}
          <div className="p-6 flex-grow flex flex-col" id="tab_contents">
            
            {/* 1. GITHUB TAB */}
            {activeTab === "github" && (
              <div className="space-y-6 flex-grow flex flex-col" id="github_tab_content">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                      <Github className="h-5 w-5 text-emerald-400" />
                      إدارة مستودعات جيت هاب المتكاملة
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1">
                      قم بإنشاء مستودعات جديدة ومزامنتها لحظياً مع لوحة تحكم Netlify.
                    </p>
                  </div>
                  <button
                    onClick={fetchGitHubRepos}
                    className="flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300 bg-emerald-500/5 px-2.5 py-1.5 rounded-lg border border-emerald-500/20"
                  >
                    <RefreshCw className="h-3 w-3 animate-spin-hover" />
                    تحديث القائمة
                  </button>
                </div>

                {/* Form to create a repository */}
                <form onSubmit={handleAddRepo} className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl space-y-3">
                  <h4 className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <Plus className="h-3.5 w-3.5 text-emerald-400" />
                    تحديث وإنشاء مستودع جيت هاب جديد
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <input
                      type="text"
                      placeholder="اسم المستودع (مثال: my-cool-app)"
                      value={newRepoName}
                      onChange={(e) => setNewRepoName(e.target.value)}
                      required
                      className="bg-zinc-900 border border-zinc-800 focus:border-emerald-500/50 focus:outline-none rounded-lg px-3 py-2 text-xs text-zinc-200"
                    />
                    <input
                      type="text"
                      placeholder="وصف المستودع (اختياري)"
                      value={newRepoDesc}
                      onChange={(e) => setNewRepoDesc(e.target.value)}
                      className="bg-zinc-900 border border-zinc-800 focus:border-emerald-500/50 focus:outline-none rounded-lg px-3 py-2 text-xs text-zinc-200"
                    />
                    <select
                      value={newRepoLang}
                      onChange={(e) => setNewRepoLang(e.target.value)}
                      className="bg-zinc-900 border border-zinc-800 focus:border-emerald-500/50 focus:outline-none rounded-lg px-3 py-2 text-xs text-zinc-300"
                    >
                      <option value="TypeScript">TypeScript</option>
                      <option value="JavaScript">JavaScript</option>
                      <option value="React">React Native / TSX</option>
                      <option value="Go">Go Language</option>
                      <option value="Python">Python</option>
                    </select>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isAddingRepo}
                      className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-bold px-4 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      {isAddingRepo ? (
                        <>
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          جاري المزامنة...
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          إنشاء المستودع وتزامن المساعد
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {/* GitHub Repositories List */}
                <div className="space-y-2.5 overflow-y-auto max-h-[300px]">
                  {repos.length === 0 ? (
                    <div className="text-center py-8 text-zinc-500 text-xs">
                      جاري تحميل مستودعات جيت هاب...
                    </div>
                  ) : (
                    repos.map((repo) => (
                      <div
                        key={repo.id}
                        className="p-3.5 bg-zinc-900/50 hover:bg-zinc-900 border border-zinc-800/80 rounded-xl flex items-center justify-between transition-all"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-zinc-200">{repo.name}</span>
                            <span className="text-[10px] bg-zinc-800 px-2 py-0.5 rounded text-zinc-400">
                              {repo.language}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-500">{repo.description}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1 text-[11px] text-zinc-400">
                            <span>★</span>
                            <span>{repo.stars}</span>
                          </div>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full ${
                              repo.status === "synchronized"
                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                            }`}
                          >
                            {repo.status === "synchronized" ? "متزامن" : "انتظار التزامن"}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 2. NETLIFY TAB */}
            {activeTab === "netlify" && (
              <div className="space-y-6 flex-grow flex flex-col" id="netlify_tab_content">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                      <Globe className="h-5 w-5 text-emerald-400" />
                      إدارة الاستضافة السحابية Netlify
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1">
                      راقب حالة مواقعك البرمجية، وخطوط الإنتاج والـ Deploys ومزامنتها المستمرة.
                    </p>
                  </div>
                  <button
                    onClick={fetchNetlifyDeploys}
                    className="flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300 bg-emerald-500/5 px-2.5 py-1.5 rounded-lg border border-emerald-500/20"
                  >
                    <RefreshCw className="h-3 w-3 animate-spin-hover" />
                    تحديث خط الإنتاج
                  </button>
                </div>

                {/* Netlify Deploy controls */}
                <div className="p-5 bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 rounded-xl space-y-4">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <span className="text-[10px] text-zinc-400 uppercase tracking-wider font-semibold">الموقع النشط حالياً</span>
                      <h4 className="text-sm font-bold text-zinc-200">mosaed-ai-dashboard.netlify.app</h4>
                    </div>
                    <button
                      onClick={handleTriggerDeploy}
                      disabled={isTriggeringDeploy}
                      className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-bold px-4 py-2.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer transition-all"
                    >
                      <Play className="h-3.5 w-3.5 fill-zinc-950" />
                      <span>{isTriggeringDeploy ? "جاري بناء الموقع..." : "بناء ونشر فوري للموقع"}</span>
                    </button>
                  </div>

                  {netlifyStatusMessage && (
                    <div className="p-3 bg-zinc-900/80 border border-zinc-800 rounded-lg flex items-center gap-2 text-xs">
                      <Info className="h-4 w-4 text-emerald-400 shrink-0" />
                      <span className="text-zinc-300">{netlifyStatusMessage}</span>
                    </div>
                  )}
                </div>

                {/* Deployment list */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-zinc-400">سجل عمليات النشر والـ Deploys</h4>
                  <div className="space-y-2.5">
                    {deploys.length === 0 ? (
                      <p className="text-center py-6 text-zinc-500 text-xs">جاري تحميل سجلات البناء...</p>
                    ) : (
                      deploys.map((dep) => (
                        <div
                          key={dep.id}
                          className="p-3.5 bg-zinc-900/30 border border-zinc-800/80 rounded-xl flex items-center justify-between"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-zinc-300">{dep.site}</span>
                              <span className="text-[10px] bg-zinc-800 text-zinc-400 px-1.5 py-0.5 rounded">
                                {dep.branch}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-zinc-500">
                              <span>مدة البناء: {dep.duration}</span>
                              <span>•</span>
                              <span>{dep.time}</span>
                            </div>
                          </div>

                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1.5 font-medium ${
                              dep.status === "Ready"
                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                : "bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse"
                            }`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${dep.status === "Ready" ? "bg-emerald-400" : "bg-amber-400 animate-ping"}`}></span>
                            {dep.status === "Ready" ? "جاهز وعامل" : "جاري البناء"}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 3. DATABASE TAB */}
            {activeTab === "database" && (
              <div className="space-y-6 flex-grow flex flex-col" id="database_tab_content">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                      <Database className="h-5 w-5 text-emerald-400" />
                      مدير قاعدة البيانات PostgreSQL المرتبطة
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1">
                      نفذ استعلامات SQL، وقم بإضافة مستخدمين جدد، وراقب هيكل الجداول بسهولة.
                    </p>
                  </div>
                  <button
                    onClick={fetchDatabaseStatus}
                    className="flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300 bg-emerald-500/5 px-2.5 py-1.5 rounded-lg border border-emerald-500/20"
                  >
                    <RefreshCw className="h-3 w-3 animate-spin-hover" />
                    تحديث المزامنة
                  </button>
                </div>

                {/* DB status overview card */}
                {dbStatus && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-xl space-y-1">
                      <span className="text-[10px] text-zinc-500 block">مزود قاعدة البيانات</span>
                      <span className="text-xs font-bold text-zinc-300">{dbStatus.provider}</span>
                    </div>
                    <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-xl space-y-1">
                      <span className="text-[10px] text-zinc-500 block">زمن الاستجابة (Latency)</span>
                      <span className="text-xs font-bold text-emerald-400">{dbStatus.latency}</span>
                    </div>
                    <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-xl space-y-1">
                      <span className="text-[10px] text-zinc-500 block">عدد الجداول النشطة</span>
                      <span className="text-xs font-bold text-zinc-300">{dbStatus.tablesCount} (users)</span>
                    </div>
                    <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-xl space-y-1">
                      <span className="text-[10px] text-zinc-500 block">عدد السجلات الحالي</span>
                      <span className="text-xs font-bold text-zinc-300">{dbStatus.recordsCount}</span>
                    </div>
                  </div>
                )}

                {/* SQL Console Query input */}
                <form onSubmit={handleExecuteQuery} className="space-y-3 p-4 bg-zinc-950 border border-zinc-800 rounded-xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                      <Terminal className="h-4 w-4 text-emerald-400" />
                      لوحة كونسول استعلامات SQL
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDbQuery("SELECT * FROM users;")}
                        className="text-[10px] text-zinc-400 bg-zinc-900 hover:text-zinc-200 px-2 py-0.5 rounded"
                      >
                        SELECT
                      </button>
                      <button
                        type="button"
                        onClick={() => setDbQuery("INSERT INTO users (name, email, role) VALUES ('عمر الخطيب', 'omar@example.com', 'Senior Developer');")}
                        className="text-[10px] text-zinc-400 bg-zinc-900 hover:text-zinc-200 px-2 py-0.5 rounded"
                      >
                        INSERT
                      </button>
                    </div>
                  </div>

                  <textarea
                    value={dbQuery}
                    onChange={(e) => setDbQuery(e.target.value)}
                    rows={3}
                    className="w-full bg-zinc-900 border border-zinc-800 focus:border-emerald-500/50 focus:outline-none rounded-lg p-2.5 text-xs font-mono text-emerald-300"
                    placeholder="اكتب استعلام SQL هنا..."
                  />

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isExecutingDbQuery}
                      className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-bold px-4 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      {isExecutingDbQuery ? (
                        <>
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          جاري التنفيذ...
                        </>
                      ) : (
                        <>
                          <Terminal className="h-3.5 w-3.5" />
                          تنفيذ الاستعلام على السيرفر
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {/* SQL Query Result Output */}
                {dbQueryResult && (
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-zinc-400">نتيجة الاستعلام الأخير:</span>
                    <div className="p-3.5 bg-zinc-950 border border-zinc-800 rounded-xl overflow-x-auto">
                      <p className={`text-xs ${dbQueryResult.success ? "text-emerald-400" : "text-rose-400"} mb-2`}>
                        {dbQueryResult.message}
                      </p>

                      {dbQueryResult.success && dbQueryResult.rows && dbQueryResult.rows.length > 0 && (
                        <table className="w-full text-right text-xs border-collapse mt-2">
                          <thead>
                            <tr className="border-b border-zinc-800 text-zinc-400 bg-zinc-900/40">
                              {dbQueryResult.headers?.map((h, i) => (
                                <th key={i} className="p-2 text-zinc-300 font-semibold">{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {dbQueryResult.rows.map((row, idx) => (
                              <tr key={idx} className="border-b border-zinc-800/50 hover:bg-zinc-900/20 text-zinc-300">
                                <td className="p-2 font-mono">{row.id}</td>
                                <td className="p-2">{row.name}</td>
                                <td className="p-2 font-mono">{row.email}</td>
                                <td className="p-2 text-zinc-400">{row.role}</td>
                                <td className="p-2 text-[10px] text-zinc-500">{new Date(row.created_at).toLocaleString("ar-EG")}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 4. PWA TAB */}
            {activeTab === "pwa" && (
              <div className="space-y-6 flex-grow flex flex-col" id="pwa_tab_content">
                <div className="space-y-2">
                  <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                    <Download className="h-5 w-5 text-emerald-400" />
                    تطبيق ويب تقدمي قابل للتنزيل والتثبيت (PWA)
                  </h3>
                  <p className="text-xs text-zinc-400">
                    تتميز لوحة التحكم بدعم كامل لتقنية PWA لتنزيلها كتطبيق منفصل على حاسوبك أو هاتفك الذكي للعمل بسرعة وسلاسة.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-2">
                  <div className="p-5 bg-zinc-950 border border-zinc-800 rounded-xl space-y-4">
                    <h4 className="text-xs font-bold text-zinc-300 flex items-center gap-2">
                      <Layers className="h-4 w-4 text-emerald-400" />
                      مميزات نسخة التطبيق القابلة للتثبيت:
                    </h4>
                    <ul className="space-y-2.5 text-xs text-zinc-400">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span><strong>أداء أسرع واستجابة فورية:</strong> تخزين ملفات التصميم والملفات الأساسية محلياً.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span><strong>أيقونة على الشاشة الرئيسية:</strong> وصول مباشر للوحة التحكم دون كتابة الرابط مجدداً.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span><strong>واجهة مستخدم غامرة:</strong> خالية من أشرطة أدوات المتصفح التقليدية لتجربة تشبه التطبيقات المكتبية.</span>
                      </li>
                    </ul>
                  </div>

                  <div className="p-5 bg-zinc-950 border border-zinc-800 rounded-xl space-y-4 flex flex-col justify-between">
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-zinc-300 flex items-center gap-2">
                        <Info className="h-4 w-4 text-emerald-400" />
                        طريقة التثبيت اليدوي:
                      </h4>
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        إذا لم يظهر زر التثبيت التلقائي بالأعلى، يمكنك فتح إعدادات المتصفح (Chrome أو Edge أو Safari) ثم اختيار <strong>"تثبيت التطبيق"</strong> أو <strong>"إضافة إلى الشاشة الرئيسية" (Add to Home Screen)</strong>.
                      </p>
                    </div>

                    <button
                      onClick={handlePwaInstall}
                      className="w-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 py-3 rounded-xl text-xs font-bold transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/5"
                    >
                      <Download className="h-4 w-4" />
                      <span>اضغط لتثبيت التطبيق على جهازك الآن</span>
                    </button>
                  </div>
                </div>

                <div className="p-4 bg-zinc-900/40 border border-zinc-800/80 rounded-xl text-xs text-zinc-400 flex gap-2">
                  <AlertCircle className="h-4.5 w-4.5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-zinc-300 block mb-1">معلومة تقنية للمطور:</span>
                    تم دمج Service Worker و Manifest.json بنجاح في مجلد <code className="font-mono text-zinc-300 bg-zinc-950 px-1 rounded">public/</code> مما يجعل هذا التطبيق مؤهلاً بنسبة 100% لمعايير الـ Progressive Web App من Google.
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>

      </main>

      {/* Footer Branding info */}
      <footer className="border-t border-zinc-900 bg-zinc-950/80 py-6 text-center text-xs text-zinc-500 space-y-2">
        <div className="flex items-center justify-center gap-2">
          <span>مساعد AI الذكي لـ GitHub & Netlify & Databases</span>
          <span>•</span>
          <span>تطبيق ويب ذكي PWA احترافي</span>
        </div>
        <p className="text-[10px] text-zinc-600">طُوّر خصيصاً بواسطة Google AI Studio - جميع الحقوق محفوظة 2026</p>
      </footer>
    </div>
  );
}
