"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { Session } from "@supabase/supabase-js";
import { 
  Inbox, 
  MessageSquare, 
  Search, 
  Plus, 
  LogOut, 
  Tag, 
  ExternalLink, 
  Paperclip, 
  Globe, 
  FileText, 
  Loader2, 
  Sparkles,
  ArrowRight,
  User,
  Lock,
  Mail,
  AlertCircle,
  FolderPlus,
  Compass,
  Send,
  HelpCircle,
  Hash,
  X
} from "lucide-react";

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  
  // Auth Form State
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // App Dashboard State
  const [activeTab, setActiveTab] = useState<"inbox" | "chat">("inbox");
  const [items, setItems] = useState<any[]>([]);
  const [relations, setRelations] = useState<any[]>([]);
  const [uniqueTags, setUniqueTags] = useState<string[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  
  // Semantic Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedTagScope, setSelectedTagScope] = useState<string | null>(null);
  
  // RAG Chat State
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  
  // Ingestion State
  const [quickNote, setQuickNote] = useState("");
  const [quickNoteLoading, setQuickNoteLoading] = useState(false);
  const [fileDragging, setFileDragging] = useState(false);
  const [fileUploading, setFileUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Detail Drawer State
  const [selectedItem, setSelectedItem] = useState<any | null>(null);

  // Check Auth State on load
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Fetch Items & Relations from Supabase directly
  const fetchBrainData = async () => {
    if (!session) return;
    setItemsLoading(true);
    try {
      // Fetch saved items sorted by created_at desc
      const { data: itemsData, error: itemsError } = await supabase
        .table("items")
        .select("*")
        .order("created_at", { ascending: false });

      if (itemsError) throw itemsError;
      
      const loadedItems = itemsData || [];
      setItems(loadedItems);

      // Extract unique tags for filtering
      const tagsSet = new Set<string>();
      loadedItems.forEach(item => {
        if (item.tags && Array.isArray(item.tags)) {
          item.tags.forEach((t: string) => {
            if (t.trim()) tagsSet.add(t.trim().lowerCase?.() || t.trim());
          });
        }
      });
      setUniqueTags(Array.from(tagsSet));

      // Fetch links/relations between items
      const { data: relData, error: relError } = await supabase
        .table("item_relations")
        .select("*");

      if (relError) throw relError;
      setRelations(relData || []);

    } catch (e) {
      console.error("Error fetching second brain data:", e);
    } finally {
      setItemsLoading(false);
    }
  };

  useEffect(() => {
    if (session) {
      fetchBrainData();
    }
  }, [session]);

  // Debounced Semantic Search trigger
  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (searchQuery.trim() || selectedTagScope) {
        setSearchLoading(true);
        try {
          // If query is empty but tag is selected, we can search for a generic placeholder or filter locally
          const queryText = searchQuery.trim() || " ";
          const response = await fetch("http://localhost:8000/search", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              query: queryText,
              threshold: searchQuery.trim() ? 0.2 : 0.0, // Low threshold if just filtering by tag
              limit: 50,
              tag: selectedTagScope || undefined
            })
          });

          if (!response.ok) throw new Error("Search failed");
          const data = await response.json();
          if (data.status === "success") {
            setSearchResults(data.results || []);
          }
        } catch (e) {
          console.error("Semantic search error:", e);
        } finally {
          setSearchLoading(false);
        }
      } else {
        setSearchResults(null);
      }
    }, 350);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, selectedTagScope]);

  // Scroll chat window to bottom on new messages
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, chatLoading]);

  // Auth Operations
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthSubmitting(true);

    try {
      if (authMode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        alert("Verification email sent! Check your inbox.");
        setAuthMode("login");
      }
    } catch (err: any) {
      setAuthError(err.message || "Authentication failed.");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  // Quick Note Submission via local FastAPI backend
  const handleSaveQuickNote = async () => {
    if (!quickNote.trim()) return;
    setQuickNoteLoading(true);
    try {
      const response = await fetch("http://localhost:8000/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: quickNote, metadata: { source_type: "note" } })
      });

      if (!response.ok) throw new Error("Backend save failed");
      
      setQuickNote("");
      await fetchBrainData();
    } catch (e) {
      console.error("Save note error:", e);
      alert("Failed to connect to local brain server. Make sure FastAPI is running!");
    } finally {
      setQuickNoteLoading(false);
    }
  };

  // File Upload Submission via local FastAPI backend
  const handleFileUpload = async (file: File) => {
    setFileUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("metadata", JSON.stringify({ source_type: "file", origin_name: file.name }));

    try {
      const response = await fetch("http://localhost:8000/save/file", {
        method: "POST",
        body: formData
      });

      if (!response.ok) throw new Error("Backend file save failed");
      
      await fetchBrainData();
    } catch (e) {
      console.error("File upload error:", e);
      alert("Failed to upload file. Check if local FastAPI server is running.");
    } finally {
      setFileUploading(false);
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setFileDragging(true);
  };

  const onDragLeave = () => {
    setFileDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setFileDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  };

  // Conversational RAG Chat Action
  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const queryText = chatInput.trim();
    if (!queryText || chatLoading) return;

    setChatInput("");
    // 1. Add user message to stack
    const updatedMessages = [...chatMessages, { role: "user", text: queryText, tagScope: selectedTagScope }];
    setChatMessages(updatedMessages);
    setChatLoading(true);

    try {
      // 2. Query /chat backend endpoint
      const response = await fetch("http://localhost:8000/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: queryText,
          limit: 5,
          tag: selectedTagScope || undefined
        })
      });

      if (!response.ok) throw new Error("Chat generation request failed.");
      const data = await response.json();

      if (data.status === "success") {
        // 3. Add bot RAG response + returned citations to stack
        setChatMessages([
          ...updatedMessages,
          {
            role: "bot",
            text: data.answer,
            sources: data.sources || []
          }
        ]);
      } else {
        throw new Error(data.detail || "Chat failed");
      }
    } catch (err: any) {
      console.error("RAG Chat Error:", err);
      setChatMessages([
        ...updatedMessages,
        {
          role: "bot",
          text: `⚠️ Error: Could not generate answer. Make sure the local backend API server is active. (${err.message || err})`,
          sources: []
        }
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  // Helper to map connections/relations count in memory
  const getConnectionsCount = (itemId: number) => {
    return relations.filter(r => r.source_id === itemId || r.target_id === itemId).length;
  };

  // Helper to retrieve related cards list for selected item detail view
  const getRelatedItems = (itemId: number) => {
    const matchedRelIds = relations
      .filter(r => r.source_id === itemId || r.target_id === itemId)
      .map(r => r.source_id === itemId ? r.target_id : r.source_id);

    return items.filter(item => matchedRelIds.includes(item.id));
  };

  // Helper to parse message text and render clickable citations
  const renderMessageTextWithCitations = (text: string, sources: any[]) => {
    if (!sources || sources.length === 0) return <span>{text}</span>;

    // Splitting text by [1], [2] brackets regex
    const parts = text.split(/(\[\d+\])/g);
    return parts.map((part, index) => {
      const match = part.match(/^\[(\d+)\]$/);
      if (match) {
        const sourceIndex = parseInt(match[1], 10) - 1;
        const sourceCard = sources[sourceIndex];
        
        if (sourceCard) {
          return (
            <button
              key={index}
              onClick={() => setSelectedItem(sourceCard)}
              className="mx-0.5 px-1.5 py-0.5 bg-blue-900/30 hover:bg-blue-800/40 border border-blue-700/60 hover:border-blue-500 text-[10px] text-blue-300 font-bold rounded inline-flex items-center cursor-pointer transition transform active:scale-95 duration-100"
              title={sourceCard.summary || sourceCard.content.substring(0, 80) + "..."}
            >
              {part}
            </button>
          );
        }
      }
      return <span key={index}>{part}</span>;
    });
  };

  // Formatter for Dates
  const formatDate = (dateString: string) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0c0c10]">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
      </div>
    );
  }

  // ----------------------------------------------------
  // LOGIN / SIGNUP VIEW
  // ----------------------------------------------------
  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0c0c10] px-4 relative overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-900/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-900/10 rounded-full blur-[120px]" />

        <div className="w-full max-w-md p-8 rounded-2xl glass-panel relative z-10">
          <div className="flex flex-col items-center mb-8">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-blue-500/20 mb-3">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white mb-1">Lumen</h1>
            <p className="text-sm text-zinc-400">Your Personal Second Brain</p>
          </div>

          <div className="flex border-b border-zinc-800 mb-6">
            <button
              onClick={() => setAuthMode("login")}
              className={`flex-1 pb-3 text-sm font-medium transition-colors cursor-pointer ${
                authMode === "login" ? "text-blue-500 border-b-2 border-blue-500" : "text-zinc-400 hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => setAuthMode("signup")}
              className={`flex-1 pb-3 text-sm font-medium transition-colors cursor-pointer ${
                authMode === "signup" ? "text-blue-500 border-b-2 border-blue-500" : "text-zinc-400 hover:text-white"
              }`}
            >
              Create Account
            </button>
          </div>

          {authError && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-950/30 border border-red-900/50 text-red-400 text-xs mb-4">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 w-4 h-4 text-zinc-500" />
                <input
                  type="email"
                  required
                  placeholder="name@domain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm text-white placeholder-zinc-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 w-4 h-4 text-zinc-500" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm text-white placeholder-zinc-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 disabled:opacity-50 text-white rounded-lg text-sm font-semibold tracking-wide flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-purple-900/20 active:scale-[0.99] transition duration-150"
            >
              {authSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>{authMode === "login" ? "Sign In" : "Register"}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const displayedItems = searchResults !== null ? searchResults : items;

  // ----------------------------------------------------
  // MAIN DASHBOARD VIEW
  // ----------------------------------------------------
  return (
    <div className="min-h-screen flex bg-[#0c0c10] text-zinc-100 font-sans relative overflow-hidden">
      
      {/* Background glow accents */}
      <div className="absolute top-[20%] left-[-10%] w-[350px] h-[350px] bg-blue-900/5 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[20%] right-[-10%] w-[350px] h-[350px] bg-purple-900/5 rounded-full blur-[100px] pointer-events-none" />

      {/* SIDEBAR */}
      <aside className="w-64 border-r border-zinc-800 bg-[#0e0e13]/80 backdrop-blur-md flex flex-col justify-between p-4 z-20">
        <div>
          {/* Logo brand */}
          <div className="flex items-center gap-3 px-2 py-4 mb-6">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-500 to-purple-600 flex items-center justify-center shadow shadow-blue-500/20">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">Lumen</span>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5">
            <button
              onClick={() => setActiveTab("inbox")}
              className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === "inbox" ? "bg-zinc-800 text-white border-l-2 border-blue-500 pl-2.5" : "text-zinc-400 hover:bg-zinc-900/60 hover:text-white"
              }`}
            >
              <Inbox className="w-4 h-4" />
              <span>Inbox Feed</span>
            </button>
            <button
              onClick={() => setActiveTab("chat")}
              className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === "chat" ? "bg-zinc-800 text-white border-l-2 border-blue-500 pl-2.5" : "text-zinc-400 hover:bg-zinc-900/60 hover:text-white"
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>Brain Chat</span>
            </button>
          </nav>
        </div>

        {/* User profile details & Logout */}
        <div className="pt-4 border-t border-zinc-800">
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2 max-w-[150px]">
              <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-semibold text-blue-400 border border-zinc-700">
                {session.user.email?.charAt(0).toUpperCase()}
              </div>
              <div className="text-xs truncate">
                <p className="font-medium text-zinc-300 truncate">{session.user.email}</p>
                <p className="text-[10px] text-zinc-500">Free Tier</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-950/20 transition-colors cursor-pointer"
              title="Logout"
            >
              <LogOut className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col min-w-0 z-10">
        
        {/* Header */}
        <header className="h-16 border-b border-zinc-800 px-6 flex items-center justify-between bg-zinc-900/20">
          <h2 className="text-md font-semibold text-white tracking-wide">
            {activeTab === "inbox" ? "Knowledge Inbox" : "Ask Your Brain"}
          </h2>
          
          <div className="flex items-center gap-3">
            {/* Ask This Collection Scope Tag Selector */}
            {uniqueTags.length > 0 && (
              <div className="flex items-center gap-1.5 bg-zinc-900/80 border border-zinc-800/80 rounded-lg px-2 py-1 text-xs">
                <Compass className="w-3.5 h-3.5 text-purple-400" />
                <select
                  value={selectedTagScope || ""}
                  onChange={(e) => setSelectedTagScope(e.target.value || null)}
                  className="bg-transparent text-zinc-300 outline-none pr-2 text-xs cursor-pointer font-medium"
                >
                  <option value="" className="bg-zinc-950 text-zinc-400">All Collections</option>
                  {uniqueTags.map(tag => (
                    <option key={tag} value={tag} className="bg-zinc-950 text-zinc-200">#{tag}</option>
                  ))}
                </select>
                {selectedTagScope && (
                  <button 
                    onClick={() => setSelectedTagScope(null)}
                    className="p-0.5 text-zinc-500 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}

            {/* Semantic Search bar */}
            {activeTab === "inbox" && (
              <div className="relative w-64">
                <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Semantic search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-1.5 bg-zinc-900/50 border border-zinc-800 rounded-lg text-xs text-white placeholder-zinc-500 outline-none focus:border-blue-500 transition"
                />
                {searchLoading && (
                  <Loader2 className="absolute right-2.5 top-2.5 w-4 h-4 text-blue-500 animate-spin" />
                )}
              </div>
            )}
          </div>
        </header>

        {/* Page Tab Render */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col min-h-0">
          {activeTab === "inbox" ? (
            // ----------------------------------------------------
            // INBOX WORKSPACE
            // ----------------------------------------------------
            <div className="space-y-6">
              {/* Capture row (Quick Note + Dropzone) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Quick Note Box */}
                <div className="md:col-span-2 p-4 rounded-xl glass-panel flex flex-col justify-between">
                  <div className="w-full">
                    <textarea
                      placeholder="Write a quick note, paste a link or dump ideas... saved instantly."
                      value={quickNote}
                      onChange={(e) => setQuickNote(e.target.value)}
                      className="w-full h-24 bg-transparent outline-none resize-none text-sm placeholder-zinc-500 text-zinc-200"
                    />
                  </div>
                  <div className="flex justify-end pt-2 border-t border-zinc-800/40">
                    <button
                      onClick={handleSaveQuickNote}
                      disabled={quickNoteLoading || !quickNote.trim()}
                      className="px-4 py-1.5 bg-gradient-to-r from-blue-500 to-purple-600 hover:opacity-95 disabled:opacity-30 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition active:scale-[0.98]"
                    >
                      {quickNoteLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Save Note</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* File Dropzone */}
                <div
                  onDragOver={onDragOver}
                  onDragLeave={onDragLeave}
                  onDrop={onDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-4 cursor-pointer transition-all duration-200 ${
                    fileDragging 
                      ? "border-blue-500 bg-blue-950/10" 
                      : "border-zinc-800 bg-zinc-950/20 hover:border-zinc-700 hover:bg-zinc-950/30"
                  }`}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileUpload(file);
                    }}
                    className="hidden"
                    accept=".pdf,.docx,.txt,.md"
                  />
                  {fileUploading ? (
                    <Loader2 className="w-8 h-8 text-purple-400 animate-spin mb-2" />
                  ) : (
                    <FolderPlus className="w-8 h-8 text-zinc-500 mb-2" />
                  )}
                  <p className="text-xs font-semibold text-zinc-300">
                    {fileUploading ? "Uploading & Indexing..." : "Upload File"}
                  </p>
                  <p className="text-[10px] text-zinc-500 mt-1">PDF, DOCX, TXT, MD (Max 10MB)</p>
                </div>
              </div>

              {/* Cards Grid */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest">
                    {searchResults !== null ? "Search Results" : "Saved Knowledge Nodes"}
                  </h3>
                  {searchResults !== null && (
                    <button 
                      onClick={() => { setSearchQuery(""); setSelectedTagScope(null); }}
                      className="text-xs text-blue-400 hover:underline cursor-pointer"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
                
                {itemsLoading ? (
                  <div className="flex items-center justify-center py-20">
                    <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                  </div>
                ) : displayedItems.length === 0 ? (
                  <div className="text-center py-20 border border-zinc-900 rounded-2xl bg-zinc-950/10">
                    <p className="text-zinc-500 text-sm">No knowledge nodes found matching filters.</p>
                    <p className="text-xs text-zinc-600 mt-1">Try another search query or scope tag.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {displayedItems.map((item) => {
                      const connections = getConnectionsCount(item.id);
                      const source_type = item.metadata?.source_type || "note";
                      const filename = item.metadata?.filename;
                      const source_url = item.metadata?.url;
                      const matchPct = item.similarity ? Math.round(item.similarity * 100) : null;

                      return (
                        <div
                          key={item.id}
                          onClick={() => setSelectedItem(item)}
                          className="glass-card p-4 rounded-xl cursor-pointer flex flex-col justify-between min-h-[160px]"
                        >
                          <div>
                            {/* Card Source Meta info */}
                            <div className="flex items-center justify-between text-[10px] text-zinc-500 mb-2.5">
                              <span className="flex items-center gap-1">
                                {source_type === "file" ? (
                                  <>
                                    <FileText className="w-3.5 h-3.5 text-purple-400" />
                                    <span className="truncate max-w-[120px]" title={filename}>{filename}</span>
                                  </>
                                ) : source_url ? (
                                  <>
                                    <Globe className="w-3.5 h-3.5 text-blue-400" />
                                    <span className="truncate max-w-[120px]" title={source_url}>
                                      {new URL(source_url).hostname}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Paperclip className="w-3.5 h-3.5 text-zinc-400" />
                                    <span>Quick Note</span>
                                  </>
                                )}
                              </span>
                              <span>{formatDate(item.created_at)}</span>
                            </div>

                            {/* Summary / Content Preview */}
                            <p className="text-xs text-zinc-300 leading-relaxed font-medium mb-3 line-clamp-3">
                              {item.summary || item.content}
                            </p>
                          </div>

                          {/* Tags & Connection Badge */}
                          <div className="flex flex-col gap-2 mt-2 border-t border-zinc-800/40 pt-2.5">
                            {item.tags && item.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {item.tags.slice(0, 3).map((tag: string, index: number) => (
                                  <span key={index} className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800/80 text-[9px] text-zinc-400">
                                    <Tag className="w-2 h-2" />
                                    <span>{tag}</span>
                                  </span>
                                ))}
                              </div>
                            )}
                            
                            <div className="flex items-center justify-between text-[10px] text-zinc-500 font-semibold mt-1">
                              <span className="text-zinc-500">
                                {matchPct !== null ? (
                                  <span className="text-emerald-400">🎯 {matchPct}% match</span>
                                ) : (
                                  `ID: ${item.id}`
                                )}
                              </span>
                              {connections > 0 && (
                                <span className="text-blue-400 flex items-center gap-1">
                                  <span>🔗 {connections} connections</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            // ----------------------------------------------------
            // CHAT WORKSPACE (Day 2/3 of Phase 4)
            // ----------------------------------------------------
            <div className="flex-1 flex flex-col justify-between min-h-0 bg-[#0e0e13]/40 border border-zinc-800/60 rounded-2xl overflow-hidden glass-panel">
              {/* Chat Message Panel */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {chatMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-8 max-w-lg mx-auto">
                    <div className="w-10 h-10 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-center justify-center mb-4 text-blue-400">
                      <Sparkles className="w-5 h-5 animate-pulse" />
                    </div>
                    <h3 className="text-md font-bold text-white tracking-wide">Lumen Second Brain Chat</h3>
                    <p className="text-xs text-zinc-500 mt-2 leading-relaxed">
                      Ask questions grounded directly in your own knowledge. Any query will search your notes and return cited facts.
                    </p>
                    
                    {selectedTagScope && (
                      <div className="mt-4 px-3 py-1 bg-purple-950/20 border border-purple-900/50 text-purple-400 rounded-full text-xs inline-flex items-center gap-1.5">
                        <Compass className="w-3.5 h-3.5" />
                        <span>Scoped to #{selectedTagScope} collection</span>
                      </div>
                    )}

                    <div className="mt-6 w-full grid grid-cols-2 gap-3 text-left">
                      <button 
                        onClick={() => setChatInput("What is the Lumen pricing?")}
                        className="p-3 bg-zinc-900/30 hover:bg-zinc-900/60 border border-zinc-800/80 rounded-xl text-[11px] text-zinc-400 hover:text-white transition cursor-pointer"
                      >
                        "What is the Lumen pricing?"
                      </button>
                      <button 
                        onClick={() => setChatInput("Show me what I know about AI context tools")}
                        className="p-3 bg-zinc-900/30 hover:bg-zinc-900/60 border border-zinc-800/80 rounded-xl text-[11px] text-zinc-400 hover:text-white transition cursor-pointer"
                      >
                        "Show me my notes on AI tools"
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {chatMessages.map((msg, index) => (
                      <div
                        key={index}
                        className={`flex gap-3 max-w-[85%] ${msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"}`}
                      >
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-semibold border ${
                          msg.role === "user" 
                            ? "bg-zinc-800 text-blue-400 border-zinc-700" 
                            : "bg-gradient-to-tr from-blue-500 to-purple-600 text-white border-blue-500/20 shadow"
                        }`}>
                          {msg.role === "user" ? "U" : <Sparkles className="w-3.5 h-3.5" />}
                        </div>
                        
                        <div className="space-y-2">
                          <div className={`p-4.5 rounded-2xl text-xs leading-relaxed ${
                            msg.role === "user" 
                              ? "bg-blue-600/10 border border-blue-500/30 text-zinc-200" 
                              : "bg-zinc-900/60 border border-zinc-850 text-zinc-200"
                          }`}>
                            {msg.role === "user" ? (
                              <span>{msg.text}</span>
                            ) : (
                              renderMessageTextWithCitations(msg.text, msg.sources)
                            )}
                          </div>

                          {/* Message collection Scope indicator */}
                          {msg.role === "user" && msg.tagScope && (
                            <p className="text-[10px] text-zinc-500 text-right pr-2">
                              scoped to #{msg.tagScope}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                    
                    {/* loading indicator */}
                    {chatLoading && (
                      <div className="flex gap-3 max-w-[85%] mr-auto">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-600 text-white flex items-center justify-center shadow">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        </div>
                        <div className="p-4 bg-zinc-900/60 border border-zinc-850 rounded-2xl text-xs text-zinc-500 italic">
                          Searching vector engine and generating cited answer...
                        </div>
                      </div>
                    )}
                    <div ref={chatBottomRef} />
                  </div>
                )}
              </div>

              {/* Chat Input Field */}
              <form onSubmit={handleSendChatMessage} className="p-4 border-t border-zinc-800/80 bg-zinc-950/20 flex gap-2">
                <input
                  type="text"
                  placeholder={selectedTagScope ? `Ask about #${selectedTagScope} collection...` : "Ask a question from your brain..."}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  className="flex-1 bg-zinc-900/50 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-blue-500 transition"
                  disabled={chatLoading}
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  className="px-4 py-2.5 bg-gradient-to-r from-blue-500 to-purple-600 disabled:opacity-30 text-white rounded-xl text-xs font-semibold flex items-center justify-center cursor-pointer transition active:scale-[0.98]"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>
      </main>

      {/* DETAIL SIDE DRAWER PANEL */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Overlay mask */}
          <div 
            className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-300"
            onClick={() => setSelectedItem(null)}
          />
          
          {/* Drawer container */}
          <div className="relative w-full max-w-xl h-full bg-[#0e0e13] border-l border-zinc-800 p-6 shadow-2xl flex flex-col justify-between overflow-y-auto">
            <div className="space-y-6">
              {/* Drawer Title & Domain info */}
              <div className="flex items-start justify-between border-b border-zinc-800 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white tracking-tight">Brain Node Details</h2>
                  <p className="text-xs text-zinc-500 mt-1 flex items-center gap-1.5">
                    <span>Saved {formatDate(selectedItem.created_at)}</span>
                    <span>•</span>
                    <span className="text-zinc-400">{selectedItem.metadata?.source_type || "note"}</span>
                  </p>
                </div>
                <button 
                  onClick={() => setSelectedItem(null)}
                  className="text-zinc-400 hover:text-white px-2 py-1 border border-zinc-800 rounded bg-zinc-900 text-xs font-semibold cursor-pointer active:scale-95"
                >
                  Close
                </button>
              </div>

              {/* In-depth Metadata if available */}
              {selectedItem.metadata && Object.keys(selectedItem.metadata).length > 0 && (
                <div className="p-3 bg-zinc-950/40 border border-zinc-800/80 rounded-lg text-xs space-y-1 text-zinc-400">
                  <p className="font-semibold text-zinc-300 uppercase tracking-wider text-[10px] mb-2">Node Origin Meta</p>
                  {selectedItem.metadata.filename && (
                    <p><span className="text-zinc-500">File:</span> {selectedItem.metadata.filename}</p>
                  )}
                  {selectedItem.metadata.url && (
                    <p className="flex items-center gap-1.5">
                      <span className="text-zinc-500">URL:</span>
                      <a href={selectedItem.metadata.url} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline flex items-center gap-0.5">
                        <span>{selectedItem.metadata.url}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </p>
                  )}
                  {selectedItem.metadata.title && (
                    <p><span className="text-zinc-500">Page Title:</span> {selectedItem.metadata.title}</p>
                  )}
                </div>
              )}

              {/* Summary */}
              {selectedItem.summary && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest">AI Summary</h3>
                  <div className="p-4 bg-gradient-to-tr from-blue-950/10 to-purple-950/10 border border-blue-900/10 rounded-xl text-sm leading-relaxed text-zinc-200 font-medium">
                    {selectedItem.summary}
                  </div>
                </div>
              )}

              {/* Full Original Text Content */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Original Captured Text</h3>
                <div className="p-4 bg-zinc-900/20 border border-zinc-800/80 rounded-xl text-sm text-zinc-300 leading-relaxed max-h-[300px] overflow-y-auto whitespace-pre-wrap">
                  {selectedItem.content}
                </div>
              </div>

              {/* Tags list */}
              {selectedItem.tags && selectedItem.tags.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Extracted Tags</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedItem.tags.map((tag: string, index: number) => (
                      <span key={index} className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-xs text-zinc-400 font-medium">
                        <Tag className="w-3 h-3 text-zinc-500" />
                        <span>{tag}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Connected semantic links list */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Linked Knowledge Relations</h3>
                {getRelatedItems(selectedItem.id).length === 0 ? (
                  <p className="text-xs text-zinc-500">No semantic link relations detected for this note yet.</p>
                ) : (
                  <div className="space-y-2">
                    {getRelatedItems(selectedItem.id).map((relItem) => (
                      <div 
                        key={relItem.id}
                        onClick={() => setSelectedItem(relItem)}
                        className="p-3 bg-zinc-900/10 border border-zinc-850 hover:border-zinc-800/80 rounded-lg cursor-pointer flex justify-between items-center transition"
                      >
                        <div className="min-w-0 flex-1 pr-4">
                          <p className="text-xs font-medium text-zinc-200 truncate">{relItem.summary || relItem.content}</p>
                          <p className="text-[10px] text-zinc-500 mt-1">ID: {relItem.id} • {formatDate(relItem.created_at)}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-zinc-600 flex-shrink-0" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-zinc-800 pt-4 mt-8 flex justify-between text-xs text-zinc-500">
              <span>Node Database ID: {selectedItem.id}</span>
              <span>Vector dimension: 384</span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
// Stub for helper chevron
function ChevronRight(props: any) {
  return (
    <svg 
      {...props}
      xmlns="http://www.w3.org/2000/svg" 
      width="24" 
      height="24" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}
