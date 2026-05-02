'use client'
import { useState } from 'react';
import { loginAction } from './actions';
import { useRouter } from 'next/navigation';
import { User, KeyRound } from 'lucide-react';

function safeNextPath(raw: string | null): string {
    if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/dashboard';
    return raw;
}

export default function LoginPage() {
    const [userName, setUserName] = useState("");
    const [password, setPassword] = useState("");
    const router = useRouter();

    const handleLogin = async () => {
        console.log("Client: Initiating login for:", userName);

        if (!userName || !password) {
            alert("נא להזין שם משתמש וסיסמה");
            return;
        }

        const res = await loginAction({ userName });

        if (res.success) {
            if (String(res.user.Password) === String(password)) {
                localStorage.setItem('clientId', res.user.ClientID);
                const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
                router.push(safeNextPath(params.get('next')));
            } else {
                alert("סיסמה שגויה");
            }
        } else {
            alert(res.message);
        }
    };

    return (
        <div className="flex min-h-screen bg-[#f3f4f6]" dir="rtl">
            {/* צד ימין - טופס התחברות */}
            <div className="w-full lg:w-[45%] flex items-center justify-center p-8 bg-white shadow-[-10px_0_30px_rgba(0,0,0,0.05)] z-10">
                <div className="w-full max-w-md space-y-12">
                    <div className="text-right space-y-2">
                        <h1 className="text-4xl font-light text-gray-700">התחברות למערכת</h1>
                        <p className="text-gray-400">אנא הזן את פרטי המשתמש שלך</p>
                    </div>

                    <div className="space-y-10">
                        <div className="relative group">
                            <label className="block text-sm text-gray-400 mb-1">שם משתמש</label>
                            <div className="flex items-center border-b-2 border-gray-200 group-focus-within:border-slate-800 transition-colors pb-2">
                                <User className="w-5 h-5 text-gray-400 ml-3" />
                                <input
                                    type="text"
                                    className="w-full bg-transparent outline-none text-xl text-gray-700"
                                    value={userName}
                                    onChange={(e) => setUserName(e.target.value)}
                                    placeholder="הזן שם משתמש"
                                />
                            </div>
                        </div>

                        <div className="relative group">
                            <label className="block text-sm text-gray-400 mb-1">סיסמה</label>
                            <div className="flex items-center border-b-2 border-gray-200 group-focus-within:border-slate-800 transition-colors pb-2">
                                <KeyRound className="w-5 h-5 text-gray-400 ml-3" />
                                <input
                                    type="password"
                                    className="w-full bg-transparent outline-none text-xl text-gray-700"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="הזן סיסמה"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-4 pt-6">
                        <button
                            onClick={handleLogin}
                            className="w-full h-14 bg-slate-900 text-white rounded-full text-xl font-medium hover:bg-black transition-all shadow-lg active:scale-[0.98]"
                        >
                            כניסה למערכת
                        </button>
                        {/*
                        <button
                            onClick={() => window.close()}
                            className="w-full h-14 bg-gray-100 text-gray-600 rounded-full text-lg font-medium hover:bg-gray-200 transition-all flex items-center justify-center gap-2"
                        >
                            <LogOut className="w-5 h-5 rotate-180" />
                            יציאה מהאפליקציה
                        </button>
                        */}
                    </div>
                </div>
            </div>

            {/* צד שמאל - תמונה */}
            <div className="hidden lg:flex w-[55%] items-center justify-center p-12 bg-gray-50">
                <div className="relative w-full max-w-2xl flex flex-col items-center">
                    <img
                        src="/Login_Image.jpg"
                        alt="Welcome"
                        className="w-full h-auto rounded-3xl"
                        onError={(e) => e.currentTarget.src = 'https://i.ibb.co/L6S9zFp/welcome-placeholder.jpg'}
                    />
                    <div className="mt-8 text-center">
                        <h2 className="text-5xl font-black text-gray-200 tracking-widest uppercase">Welcome</h2>
                    </div>
                </div>
            </div>
        </div>
    );
}