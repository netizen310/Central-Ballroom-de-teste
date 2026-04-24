import React, { useState, useEffect } from 'react';
import {
  Send, CheckCircle, Clock, MessageCircle, ShieldAlert, FileText, Link as LinkIcon, Download,
  Inbox, User, LayoutTemplate, CheckSquare, Share2, Server, Loader2, ToggleLeft, ToggleRight,
  Palette, Map, Sparkles, Wand2, ArrowLeft, ArrowRight, Video, ImageIcon, ListTodo, Radar, ImagePlus, ChevronDown, KanbanSquare
} from 'lucide-react';

// ============================================================================
// 🔥 1. CONFIGURAÇÃO DO FIREBASE
// ============================================================================
const myFirebaseConfig = {
  apiKey: "AIzaSyCstEZIpAw9JCpDX4fYM1j3OkYkrw_uq7k",
  authDomain: "portal-ballroom.firebaseapp.com",
  projectId: "portal-ballroom",
  storageBucket: "portal-ballroom.firebasestorage.app",
  messagingSenderId: "234730336982",
  appId: "1:234730336982:web:f335eef09d040802b3cf77"
};

import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, addDoc, onSnapshot, doc, updateDoc, deleteDoc } from 'firebase/firestore';

const appId = 'portal-pedidos-ballroom';
let firebaseApp, auth, db;
let isFirebaseConfigured = false;

try {
  if (myFirebaseConfig.apiKey) {
    firebaseApp = initializeApp(myFirebaseConfig);
    auth = getAuth(firebaseApp);
    db = getFirestore(firebaseApp);
    isFirebaseConfigured = true;
  }
} catch (e) {
  console.warn("Aguardando Firebase...");
}

// ============================================================================
// 🤖 2. CONFIGURAÇÃO DA IA (CHAVE SEGURA)
// ============================================================================
// O código vai procurar a chave no "Cofre" da Vercel
const apiKey = import.meta.env ? import.meta.env.VITE_GEMINI_API_KEY : '';

const fetchWithBackoff = async (url, options) => {
  if (!apiKey) {
    throw new Error('Chave da API não configurada na Vercel (VITE_GEMINI_API_KEY).');
  }
  const response = await fetch(url, options);
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData?.error?.message || `Erro: ${response.status}`);
  }
  return await response.json();
};

const App = () => {
  const [user, setUser] = useState(null);
  const [mainRoute, setMainRoute] = useState('central'); // 'central', 'studio', 'inbox'
  const [requests, setRequests] = useState([]);
  const [productionItems, setProductionItems] = useState([]);

  // Estados da Central de IA
  const [isGenerating, setIsGenerating] = useState(false);
  const [apiError, setApiError] = useState('');
  const [generatedPost, setGeneratedPost] = useState(null);
  const [customIdeaInput, setCustomIdeaInput] = useState('');

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const initAuth = async () => { try { await signInAnonymously(auth); } catch (e) { console.error(e); } };
    initAuth();
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !user) return;
    
    // Escutar Pedidos (Inbox)
    const reqRef = collection(db, 'artifacts', appId, 'public', 'data', 'requests');
    const unsubReq = onSnapshot(reqRef, (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setRequests(data.sort((a, b) => b.timestamp - a.timestamp));
    });

    // Escutar Produção
    const prodRef = collection(db, 'artifacts', appId, 'public', 'data', 'production');
    const unsubProd = onSnapshot(prodRef, (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setProductionItems(data.sort((a, b) => b.timestamp - a.timestamp));
    });

    return () => { unsubReq(); unsubProd(); };
  }, [user]);

  // Função para Gerar Arte com IA (Exemplo simplificado para o Studio)
  const generateNewPostWithAI = async () => {
    setIsGenerating(true);
    setApiError('');
    setGeneratedPost(null);

    const prompt = `Crie uma diretriz de post para Instagram de um espaço de casamentos de luxo. 
    Tema: ${customIdeaInput || 'Encantar Noivas'}. 
    Retorne um JSON estrito com: "visual" (descrição da arte), "texto_arte" (frases na imagem), "legenda" (texto do post) e "cta" (chamada).`;

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
      const data = await fetchWithBackoff(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' }
        }),
      });

      const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (responseText) {
        setGeneratedPost(JSON.parse(responseText));
      } else {
        throw new Error('Resposta vazia da IA.');
      }
    } catch (error) {
      setApiError(`🚨 Erro da IA: ${error.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateReqStatus = async (id, currentStatus) => {
    const newStatus = currentStatus === 'pendente' ? 'entregue' : 'pendente';
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'requests', id), { status: newStatus });
  };

  return (
    <div className="min-h-screen bg-stone-950 font-sans text-stone-800 pb-12">
      {/* HEADER DA CENTRAL */}
      <div className="bg-stone-900 border-b border-stone-800 p-6 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-3">
            <MessageCircle className="w-10 h-10 text-emerald-500" />
            <h1 className="text-white font-bold text-3xl tracking-tight">Central Ballroom</h1>
          </div>
          <div className="flex bg-stone-800 p-1.5 rounded-2xl border border-stone-700">
            <button onClick={() => setMainRoute('central')} className={`px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${mainRoute === 'central' ? 'bg-stone-900 text-emerald-400 shadow-md' : 'text-stone-400 hover:text-white'}`}>Painel Wpp</button>
            <button onClick={() => setMainRoute('studio')} className={`px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${mainRoute === 'studio' ? 'bg-stone-900 text-teal-400 shadow-md' : 'text-stone-400 hover:text-white'}`}>Studio de Artes</button>
            <button onClick={() => setMainRoute('inbox')} className={`px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${mainRoute === 'inbox' ? 'bg-stone-900 text-fuchsia-400 shadow-md' : 'text-stone-400 hover:text-white'}`}>Caixa de Entrada</button>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto p-6 mt-6">
        
        {/* ================= ABA: STUDIO DE ARTES (COM IA) ================= */}
        {mainRoute === 'studio' && (
          <div className="bg-stone-900 p-8 rounded-3xl border border-stone-800 shadow-xl">
            <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2"><Palette className="text-teal-500"/> Studio de Artes Criativas (IA)</h2>
            
            <div className="bg-stone-950 p-6 rounded-2xl border border-stone-800 mb-8">
              <label className="block text-sm font-bold text-stone-400 mb-2">Qual tema de post você quer gerar agora?</label>
              <div className="flex gap-3">
                <input 
                  type="text" 
                  value={customIdeaInput}
                  onChange={(e) => setCustomIdeaInput(e.target.value)}
                  placeholder="Ex: Carrossel sobre como escolher o vestido ideal..." 
                  className="flex-1 bg-stone-900 border border-stone-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-teal-500/50"
                />
                <button 
                  onClick={generateNewPostWithAI}
                  disabled={isGenerating}
                  className="bg-teal-600 hover:bg-teal-500 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all disabled:opacity-50"
                >
                  {isGenerating ? <Loader2 className="w-5 h-5 animate-spin"/> : <Sparkles className="w-5 h-5"/>}
                  Gerar com IA
                </button>
              </div>
              {apiError && <p className="text-rose-400 text-sm mt-3 font-mono">{apiError}</p>}
            </div>

            {generatedPost && (
              <div className="bg-stone-950 p-6 rounded-2xl border border-teal-900/50 space-y-6 animate-in fade-in">
                <div>
                  <h4 className="text-teal-400 font-bold mb-2 flex items-center gap-2"><ImageIcon className="w-4 h-4"/> Direção Visual</h4>
                  <p className="text-stone-300 text-sm">{generatedPost.visual}</p>
                </div>
                <div>
                  <h4 className="text-amber-400 font-bold mb-2">Textos na Imagem</h4>
                  <p className="text-white font-bold whitespace-pre-line">{generatedPost.texto_arte}</p>
                </div>
                <div>
                  <h4 className="text-fuchsia-400 font-bold mb-2">Legenda do Post</h4>
                  <p className="text-stone-300 text-sm whitespace-pre-line">{generatedPost.legenda}</p>
                </div>
                <div className="bg-emerald-900/20 p-4 rounded-xl border border-emerald-900/50">
                  <h4 className="text-emerald-400 text-xs uppercase font-bold mb-1">Call to Action</h4>
                  <p className="text-emerald-300 font-bold">{generatedPost.cta}</p>
                </div>
              </div>
            )}
            {!generatedPost && !isGenerating && (
              <div className="text-center p-12 text-stone-500 border-2 border-dashed border-stone-800 rounded-2xl">
                A IA está pronta. Digite um tema acima e clique em Gerar!
                <br/><span className="text-xs mt-2 block">(Lembre-se: Só vai funcionar depois que você colocar a chave VITE_GEMINI_API_KEY na Vercel)</span>
              </div>
            )}
          </div>
        )}

        {/* ================= ABA: CAIXA DE ENTRADA (PEDIDOS DO PORTAL) ================= */}
        {mainRoute === 'inbox' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2"><Inbox className="text-fuchsia-500"/> Pedidos do Portal de Clientes</h2>
            {requests.length === 0 ? (
              <div className="text-center p-12 text-stone-500 border-2 border-dashed border-stone-800 rounded-2xl">A caixa está limpa. Aguardando pedidos do portal.</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {requests.map(req => (
                  <div key={req.id} className={`p-6 rounded-2xl border ${req.status === 'entregue' ? 'bg-stone-900/50 border-stone-800 opacity-70' : 'bg-stone-900 border-fuchsia-900/50'}`}>
                    <div className="flex justify-between items-start mb-4">
                      <span className={`text-[10px] uppercase font-bold px-2.5 py-1 rounded-full ${req.status === 'pendente' ? 'bg-fuchsia-500/10 text-fuchsia-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                        {req.status === 'pendente' ? 'Pendente' : 'Entregue'}
                      </span>
                    </div>
                    <h3 className="font-bold text-white mb-1"><User className="inline w-4 h-4 text-stone-500 mr-1"/> {req.requesterName}</h3>
                    <p className="text-stone-400 text-xs mb-3">Tema: {req.theme}</p>
                    <p className="text-sm text-stone-300 bg-stone-950 p-3 rounded-xl border border-stone-800 mb-4">{req.description}</p>
                    
                    <button onClick={() => handleUpdateReqStatus(req.id, req.status)} className={`w-full py-2.5 rounded-xl font-bold text-sm transition-colors ${req.status === 'pendente' ? 'bg-stone-800 text-white hover:bg-stone-700' : 'bg-stone-800 text-emerald-400 hover:bg-stone-700'}`}>
                      {req.status === 'pendente' ? 'Marcar como Lido/Entregue' : 'Reabrir Pedido'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= ABA: CENTRAL (RESUMO) ================= */}
        {mainRoute === 'central' && (
          <div className="flex flex-col items-center justify-center p-12 text-center min-h-[50vh]">
             <ShieldAlert className="w-16 h-16 text-emerald-500 mb-6 opacity-80" />
             <h2 className="text-3xl font-bold text-white mb-4">Sua Central de Comando Operacional</h2>
             <p className="text-stone-400 max-w-lg">
               Use as abas acima para navegar. O Firebase está conectado. 
               <br/><br/>
               Para a Inteligência Artificial funcionar, envie este código para a Vercel e adicione a sua chave no painel de Environment Variables (Variáveis de Ambiente).
             </p>
          </div>
        )}

      </main>
    </div>
  );
};

export default App;