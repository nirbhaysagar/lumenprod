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
  FolderPlus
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
  const [itemsLoading, setItemsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  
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
      setItems(itemsData || []);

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
      // Refresh items list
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

  // Formatter for Dates
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  // Inline styling for spinner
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
              className={`flex-1 pb-3 text-sm font-medium transition-colors ${
                authMode === "login" ? "text-blue-500 border-b-2 border-blue-500" : "text-zinc-400 hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => setAuthMode("signup")}
              className={`flex-1 pb-3 text-sm font-medium transition-colors ${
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
          <div className="flex items-center gap-3 w-72">
            <div className="relative w-full">
              <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                placeholder="Search by meaning..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 bg-zinc-900/50 border border-zinc-800 rounded-lg text-xs text-white placeholder-zinc-500 outline-none focus:border-blue-500 transition"
              />
            </div>
          </div>
        </header>

        {/* Page Tab Render */}
        <div className="flex-1 overflow-y-auto p-6">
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
                <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4">Saved Knowledge Nodes</h3>
                
                {itemsLoading ? (
                  <div className="flex items-center justify-center py-20">
                    <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                  </div>
                ) : items.length === 0 ? (
                  <div className="text-center py-20 border border-zinc-900 rounded-2xl bg-zinc-950/10">
                    <p className="text-zinc-500 text-sm">Your second brain is empty.</p>
                    <p className="text-xs text-zinc-600 mt-1">Use the Chrome extension or write a quick note to add knowledge.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {items.map((item) => {
                      const connections = getConnectionsCount(item.id);
                      const source_type = item.metadata?.source_type || "note";
                      const filename = item.metadata?.filename;
                      const source_url = item.metadata?.url;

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
                              <span className="text-zinc-500">ID: {item.id}</span>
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
            // CHAT WORKSPACE SKELETON (Week 7 Target)
            // ----------------------------------------------------
            <div className="h-full flex flex-col justify-center items-center text-center p-8 border border-zinc-900 rounded-2xl bg-zinc-950/10">
              <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center mb-4 text-purple-400">
                <MessageSquare className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-semibold text-white">Brain Chat Q&A is Coming</h3>
              <p className="text-sm text-zinc-500 max-w-sm mt-1.5">
                Week 7 task. We will connect the FastAPI `/chat` endpoint to ask questions and stream cited answers here.
              </p>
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
