import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    CreditCard,
    PlusCircle,
    CheckCircle2,
    Info,
    ArrowLeft,
    Loader2,
    AlertCircle,
    Activity,
    TrendingUp,
    Clock,
    MapPin
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from "@/components/ui/select";
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { apiClient } from '@/lib/api';
import { fuelService } from '@/services/fuelService';
import { Vehicle, FuelEntry } from '@/types';
import { cn } from '@/lib/utils';

const FuelRechargePage = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const { toast } = useToast();
    const queryClient = useQueryClient();

    const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
    const [amount, setAmount] = useState<number>(0);
    const [ristourne, setRistourne] = useState<number>(0);
    const [bonus, setBonus] = useState<number>(0);
    const [station, setStation] = useState<string>('');
    const [notes, setNotes] = useState<string>('');
    const [prixUnitaire, setPrixUnitaire] = useState<number>(0);
    const [dateRecharge, setDateRecharge] = useState<string>(new Date().toISOString().split('T')[0]);

    // Data fetching
    const { data: vehicles = [], isLoading: isLoadingVehicles } = useQuery<Vehicle[]>({
        queryKey: ['vehicles'],
        queryFn: async () => {
            const res = await apiClient.get<Vehicle[]>('/vehicles');
            return res.data;
        },
    });

    const { data: fuelEntries = [], isLoading: isLoadingEntries } = useQuery<FuelEntry[]>({
        queryKey: ['fuelEntries', user?.role, user?.profileEmail || user?.email, 'all'],
        queryFn: () => fuelService.getAll(user?.role, user?.profileEmail || user?.email, 'all'),
        refetchInterval: 5000,
        staleTime: 0
    });

    const { data: recapData = [] } = useQuery({
        queryKey: ['fuelRecap'],
        queryFn: () => fuelService.getRecapData(),
        refetchInterval: 5000
    });

    const vehiclesWithCards = vehicles.filter(v => !!v.num_nouvelle_carte_carburant);
    const selectedVehicle = vehicles.find(v => v.id === selectedVehicleId);

    // Get latest balance for selected card/vehicle from GLOBAL recap
    const selectedRecap = recapData.find(r => r.id === selectedVehicleId);
    const currentBalance = selectedRecap?.nouveauSolde || 0;

    // Auto-fill price when vehicle changes
    React.useEffect(() => {
        const lastPrice = (selectedRecap?.derniereConsommation as any)?.prixUnitaire;
        if (lastPrice) {
            setPrixUnitaire(lastPrice);
        }
    }, [selectedVehicleId, selectedRecap]);

    const estimatedNewBalance = currentBalance + amount + ristourne + bonus;

    const saveMutation = useMutation({
        mutationFn: async (data: any) => {
            return fuelService.create(data);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fuelEntries'] });
            toast({
                title: "✔ Operation reussie",
                description: "La recharge a été enregistrée avec succès.",
                className: "bg-green-500 text-white"
            });
            setTimeout(() => {
                window.location.reload();
            }, 500);
        },
        onError: (error: any) => {
            toast({
                title: "Erreur",
                description: "Impossible d'enregistrer la recharge.",
                variant: "destructive",
            });
        },
    });

    const handleAmountPreset = (value: number) => {
        setAmount(prev => prev + value);
    };

    const handleSave = () => {
        if (!selectedVehicleId || amount <= 0 || !prixUnitaire || prixUnitaire <= 0) {
            toast({
                title: "Champs obligatoires manquants",
                description: "Veuillez renseigner le prix unitaire.",
                variant: "destructive"
            });
            return;
        }

        const technicalEntry = {
            vehiculeId: selectedVehicleId,
            montantRecharge: amount,
            montantRistourne: ristourne,
            bonus: bonus,
            prixUnitaire: prixUnitaire,
            ancienSolde: currentBalance,
            nouveauSolde: estimatedNewBalance,
            station: station,
            notes: notes,
            date: dateRecharge,  // informational only, no effect on balance
            statut: 'en_attente',
            demandeurId: user?.id,
            numeroTicket: `RCH-${Date.now().toString().slice(-6)}`,
            heure: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
            produit: selectedVehicle?.carburant || 'Recharge Carte',
            totalAchete: 0,
            soldeTicket: 0,
        };

        saveMutation.mutate(technicalEntry);
    };

    if (isLoadingVehicles || isLoadingEntries) {
        return (
            <div className="flex h-[80vh] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            </div>
        );
    }

    return (
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
            {/* Header with back button */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => navigate('/fuel')}
                        className="rounded-full bg-indigo-50 dark:bg-zinc-900 border border-indigo-100 dark:border-zinc-800"
                    >
                        <ArrowLeft className="h-5 w-5 text-indigo-600" />
                    </Button>
                    <div>
                        <h1 className="text-3xl font-black tracking-tight">Nouvelle Recharge</h1>
                        <p className="text-sm text-muted-foreground font-medium">Ajoutez des fonds sur vos cartes de gestion carburant</p>
                    </div>
                </div>
                <Badge variant="outline" className="h-8 px-4 bg-indigo-50/50 dark:bg-indigo-900/10 border-indigo-200 dark:border-indigo-900/30 text-indigo-600">
                    Système Sécurisé
                </Badge>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Column 1: Form (Left) */}
                <div className="lg:col-span-12 xl:col-span-6 space-y-8">
                    <div className="bg-white dark:bg-zinc-900 rounded-[32px] border border-border/50 p-8 shadow-sm space-y-8">
                        {/* Step 1: Card Selection */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-3 border-l-4 border-indigo-600 pl-4 py-1">
                                <h2 className="text-xl font-black tracking-tight">1. Sélectionner la Carte</h2>
                                <Badge className="bg-indigo-600 text-[10px] uppercase font-black">Requis</Badge>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {vehiclesWithCards.map(v => (
                                    <button
                                        key={v.id}
                                        onClick={() => setSelectedVehicleId(v.id)}
                                        className={cn(
                                            "p-5 rounded-[24px] border-2 text-left transition-all relative overflow-hidden group",
                                            selectedVehicleId === v.id
                                                ? "border-indigo-600 bg-indigo-50/50 dark:bg-indigo-900/10 ring-4 ring-indigo-600/5"
                                                : "border-border/60 bg-white dark:bg-zinc-900/50 hover:border-indigo-300 hover:bg-slate-50 dark:hover:bg-zinc-900"
                                        )}
                                    >
                                        <div className="flex justify-between items-start mb-3">
                                            <div className="p-3 rounded-xl bg-white dark:bg-zinc-800 shadow-sm">
                                                <CreditCard className={cn(
                                                    "h-5 w-5",
                                                    selectedVehicleId === v.id ? "text-indigo-600" : "text-muted-foreground"
                                                )} />
                                            </div>
                                            <div className={cn(
                                                "h-6 w-6 rounded-full flex items-center justify-center transition-all",
                                                selectedVehicleId === v.id ? "bg-indigo-600 text-white scale-110" : "bg-muted text-muted-foreground"
                                            )}>
                                                <CheckCircle2 className="h-4 w-4" />
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between">
                                            <div className="font-black text-lg">Carte {v.marque}</div>
                                            <Badge variant="outline" className="text-[9px] font-black bg-zinc-100 dark:bg-zinc-800 border-none px-2 py-0.5 rounded-md whitespace-nowrap">
                                                {v.immatriculation}
                                            </Badge>
                                        </div>
                                        <div className="text-sm font-mono tracking-wider opacity-60 truncate">{v.num_nouvelle_carte_carburant}</div>

                                        <div className="mt-4 pt-4 border-t border-border/50 flex items-center justify-between">
                                            <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Solde Actuel</span>
                                            <span className="font-black text-indigo-600">
                                                {(recapData.find(r => r.id === v.id)?.nouveauSolde || 0).toLocaleString()} Ar
                                            </span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Step 2: Amount & Financials */}
                        <div className="space-y-6">
                            <div className="flex items-center gap-3 border-l-4 border-emerald-600 pl-4 py-1">
                                <h2 className="text-xl font-black tracking-tight">2. Montant & Détails Financiers</h2>
                            </div>

                            {/* Row 1: Date, Ancien Solde, Montant Recharge */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="space-y-2">
                                    <Label className="text-[10px] uppercase font-black tracking-widest opacity-60">Date de Recharge <span className="text-red-500">*</span></Label>
                                    <Input
                                        type="date"
                                        value={dateRecharge}
                                        onChange={(e) => setDateRecharge(e.target.value)}
                                        className="h-14 px-4 font-black bg-slate-50 dark:bg-zinc-950 border border-border/40 rounded-xl focus-visible:ring-sky-500"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-[10px] uppercase font-black tracking-widest opacity-60">Ancien Solde</Label>
                                    <div className="h-14 flex items-center px-4 bg-slate-100 dark:bg-zinc-800 rounded-xl font-black text-indigo-600 border border-border/40">
                                        {currentBalance.toLocaleString()} Ar
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-[10px] uppercase font-black tracking-widest opacity-60">Montant Recharge <span className="text-red-500">*</span></Label>
                                    <div className="relative">
                                        <Input
                                            type="number"
                                            value={amount || ''}
                                            onChange={(e) => setAmount(Number(e.target.value))}
                                            className="h-14 pl-4 font-black bg-slate-50 dark:bg-zinc-950 border-none rounded-xl focus-visible:ring-indigo-600"
                                            placeholder="0"
                                        />
                                        <div className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold opacity-40">Ar</div>
                                    </div>
                                </div>
                            </div>

                            {/* Row 2: Bonus, Ristourne, Prix Unitaire */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="space-y-2">
                                    <Label className="text-[10px] uppercase font-black tracking-widest opacity-60">Bonus sur Recharge <span className="text-red-500">*</span></Label>
                                    <div className="relative">
                                        <Input
                                            type="number"
                                            value={bonus || ''}
                                            onChange={(e) => setBonus(Number(e.target.value))}
                                            className="h-14 pl-4 font-black bg-slate-50 dark:bg-zinc-950 border-none rounded-xl focus-visible:ring-amber-500"
                                            placeholder="0"
                                        />
                                        <div className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold opacity-40">Ar</div>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-[10px] uppercase font-black tracking-widest opacity-60">Montant Ristourne</Label>
                                    <div className="relative">
                                        <Input
                                            type="number"
                                            value={ristourne || ''}
                                            onChange={(e) => setRistourne(Number(e.target.value))}
                                            className="h-14 pl-4 font-black bg-slate-50 dark:bg-zinc-950 border-none rounded-xl focus-visible:ring-emerald-600"
                                            placeholder="0"
                                        />
                                        <div className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold opacity-40">Ar</div>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-[10px] uppercase font-black tracking-widest opacity-60">
                                        Prix Unitaire ({selectedVehicle?.carburant || '...'}) <span className="text-red-500">*</span>
                                    </Label>
                                    <div className="relative">
                                        <Input
                                            type="number"
                                            value={prixUnitaire || ''}
                                            onChange={(e) => setPrixUnitaire(Number(e.target.value))}
                                            className="h-14 pl-4 font-black bg-slate-50 dark:bg-zinc-950 border-none rounded-xl focus-visible:ring-indigo-600"
                                            placeholder="Ex: 5900"
                                        />
                                        <div className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold opacity-40">Ar/L</div>
                                    </div>
                                </div>
                            </div>


                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="md:col-span-2 space-y-4">
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        {[50000, 100000, 250000, 500000].map(val => (
                                            <Button
                                                key={val}
                                                type="button"
                                                variant="outline"
                                                onClick={() => handleAmountPreset(val)}
                                                className="h-12 rounded-xl text-[10px] font-black uppercase tracking-widest border-indigo-100 dark:border-zinc-800 hover:bg-indigo-600 hover:text-white transition-all active:scale-95"
                                            >
                                                +{val.toLocaleString()}
                                            </Button>
                                        ))}
                                    </div>
                                </div>

                                <div className="p-6 rounded-[24px] bg-indigo-600 text-white space-y-2 shadow-xl shadow-indigo-200 dark:shadow-none relative overflow-hidden flex flex-col justify-center min-h-[100px]">
                                    <div className="absolute top-0 right-0 p-4 opacity-10">
                                        <Activity className="h-12 w-12" />
                                    </div>
                                    <p className="text-[9px] font-black uppercase tracking-[0.2em] opacity-80">Nouveau Solde Final</p>
                                    <div className="space-y-0.5">
                                        <h3 className="text-2xl font-black tabular-nums">{estimatedNewBalance.toLocaleString()} Ar</h3>
                                        <p className="text-[9px] font-medium opacity-60">Calculé automatiquement</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Step 3: Station & Notes */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-4">
                                <div className="flex items-center gap-3 border-l-4 border-amber-500 pl-4 py-1">
                                    <h2 className="text-xl font-black tracking-tight">3. Station de Recharge</h2>
                                </div>
                                <Select value={station} onValueChange={setStation}>
                                    <SelectTrigger className="h-16 bg-slate-50/50 dark:bg-zinc-950/50 border-none rounded-[24px] px-6 text-lg font-bold focus:ring-amber-500">
                                        <div className="flex items-center gap-3">
                                            <MapPin className="h-5 w-5 text-amber-500" />
                                            <SelectValue placeholder="Choisir une station" />
                                        </div>
                                    </SelectTrigger>
                                    <SelectContent className="rounded-2xl border-border/50 shadow-xl">
                                        <SelectItem value="Shell" className="h-12 font-bold">Shell</SelectItem>
                                        <SelectItem value="Total energie" className="h-12 font-bold">Total energie</SelectItem>
                                        <SelectItem value="Galana" className="h-12 font-bold">Galana</SelectItem>
                                        <SelectItem value="Jovena" className="h-12 font-bold">Jovena</SelectItem>
                                        <SelectItem value="Autre" className="h-12 font-bold">Autre</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-4">
                                <div className="flex items-center gap-3 border-l-4 border-zinc-400 pl-4 py-1">
                                    <h2 className="text-xl font-black tracking-tight">4. Notes Additionnelles</h2>
                                </div>
                                <Textarea
                                    placeholder="Ex: Budget mensuel février 2026..."
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    className="bg-slate-50/50 dark:bg-zinc-950/50 border-none rounded-[24px] p-6 min-h-[64px] h-16 focus-visible:ring-zinc-400 transition-all resize-none"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end gap-6">
                        <Button
                            variant="ghost"
                            onClick={() => navigate('/fuel')}
                            className="h-16 px-10 rounded-2xl font-bold tracking-tight hover:bg-zinc-200/50"
                        >
                            Annuler
                        </Button>
                        <Button
                            onClick={handleSave}
                            disabled={!selectedVehicleId || amount <= 0 || !prixUnitaire || prixUnitaire <= 0 || saveMutation.isPending}
                            className="h-16 px-16 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-xl shadow-2xl shadow-indigo-200 dark:shadow-none transition-all active:scale-95 gap-3"
                        >
                            {saveMutation.isPending ? <Loader2 className="h-6 w-6 animate-spin" /> : <CheckCircle2 className="h-7 w-7" />}
                            VALIDER LA RECHARGE
                        </Button>
                    </div>
                </div>

                {/* Column 2: History & Stats (Center/Right) */}
                <div className="lg:col-span-12 xl:col-span-3 space-y-6">
                    <div className="bg-white dark:bg-zinc-900 rounded-[32px] border border-border/50 p-6 shadow-sm space-y-6">
                        <div className="flex items-center gap-3">
                            <div className="p-3 rounded-2xl bg-indigo-600/10 text-indigo-600">
                                <Activity className="h-5 w-5" />
                            </div>
                            <h3 className="font-black tracking-tight">Dernières Recharges</h3>
                        </div>

                        <div className="space-y-4">
                            {fuelEntries
                                .filter(e => e.produit === 'Recharge Carte' || (e.montantRecharge && e.montantRecharge > 0))
                                .sort((a, b) => {
                                    const dateA = new Date(`${a.date}T${a.heure || '00:00'}`).getTime();
                                    const dateB = new Date(`${b.date}T${b.heure || '00:00'}`).getTime();
                                    if (dateB !== dateA) return dateB - dateA;
                                    return (b.createdAt || '').localeCompare(a.createdAt || '');
                                })
                                .slice(0, 5)
                                .map((recharge, idx) => {
                                    const v = vehicles.find(veh => veh.id === recharge.vehiculeId);
                                    return (
                                        <div key={idx} className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-950/50 border border-border/40 hover:border-indigo-200 transition-colors group">
                                            <div className="flex justify-between items-start mb-2">
                                                <Badge variant="outline" className="text-[10px] font-black uppercase text-indigo-600 border-indigo-200">
                                                    {recharge.date.split('-').reverse().slice(0, 2).join('/')}
                                                </Badge>
                                                <div className="font-black text-emerald-600">+{recharge.montantRecharge?.toLocaleString()} Ar</div>
                                            </div>
                                            <div className="text-xs font-bold truncate mb-1">Carte {v?.marque || 'Inconnue'}</div>
                                            <div className="text-[10px] opacity-50 font-mono">{v?.num_nouvelle_carte_carburant}</div>
                                        </div>
                                    );
                                })}
                            {fuelEntries.filter(e => e.produit === 'Recharge Carte' || (e.montantRecharge && e.montantRecharge > 0)).length === 0 && (
                                <div className="py-8 text-center space-y-2 opacity-40">
                                    <Clock className="h-8 w-8 mx-auto mb-2" />
                                    <p className="text-xs font-bold">Aucun historique</p>
                                </div>
                            )}
                        </div>

                        <Button
                            variant="outline"
                            className="w-full h-12 rounded-xl text-xs font-bold border-indigo-100 dark:border-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-900/20"
                            onClick={() => navigate('/fuel')}
                        >
                            Voir tout l'historique
                        </Button>
                    </div>

                    {/* Mini KPI Card */}
                    <div className="bg-indigo-600 rounded-[32px] p-6 text-white overflow-hidden relative group">
                        <div className="absolute top-[-20px] right-[-20px] w-32 h-32 bg-white/10 rounded-full blur-2xl group-hover:scale-125 transition-transform"></div>
                        <div className="relative z-10 space-y-4">
                            <div className="text-[10px] font-black uppercase tracking-widest opacity-70">Rechargé ce mois</div>
                            <div className="text-2xl font-black">
                                {fuelEntries
                                    .filter(e => {
                                        const d = new Date(e.date);
                                        const now = new Date();
                                        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear() && (e.montantRecharge || 0) > 0;
                                    })
                                    .reduce((acc, e) => acc + (e.montantRecharge || 0), 0)
                                    .toLocaleString()} Ar
                            </div>
                            <div className="flex items-center gap-2 text-[10px] font-bold">
                                <TrendingUp className="h-3 w-3 text-emerald-300" />
                                <span className="text-emerald-300">+12%</span>
                                <span className="opacity-60">vs mois dernier</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Column 3: Context & Info (Right) */}
                <div className="lg:col-span-12 xl:col-span-3 space-y-6 sticky top-6 self-start max-h-[calc(100vh-3rem)] overflow-y-auto pb-4">
                    {/* Card Visual */}
                    <div className="bg-gradient-to-br from-zinc-900 to-black p-8 rounded-[32px] text-white shadow-2xl space-y-10 relative overflow-hidden group">
                        <div className="absolute top-[-50px] right-[-50px] w-64 h-64 bg-indigo-600/20 rounded-full blur-3xl transition-transform group-hover:scale-110"></div>

                        <div className="flex justify-between items-start">
                            <div className="font-black italic text-2xl tracking-tighter">PARC AUTO CMS</div>
                            <div className="h-10 w-14 bg-amber-400/90 rounded-lg backdrop-blur-sm shadow-inner relative overflow-hidden">
                                <div className="absolute inset-0 grid grid-cols-4 grid-rows-4 opacity-20">
                                    {[...Array(16)].map((_, i) => <div key={i} className="border-[0.5px] border-black"></div>)}
                                </div>
                            </div>
                        </div>

                        <div className="space-y-6">
                            <div className="space-y-1">
                                <div className="text-xl font-mono tracking-[0.3em] font-bold">
                                    {selectedVehicle?.num_nouvelle_carte_carburant || '•••• •••• •••• ••••'}
                                </div>
                                <div className="text-xs opacity-50 uppercase font-black tracking-widest">Code Unique Identifiant</div>
                            </div>

                            <div className="flex justify-between items-end">
                                <div className="space-y-1 flex-1 mr-4">
                                    <div className="text-xs opacity-50 uppercase font-black tracking-widest leading-none mb-1">Titulaire / Véhicule</div>
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="text-sm font-black uppercase font-mono truncate">{user?.name || 'ADMIN PARC'}</div>
                                        <div className="text-[10px] font-black text-indigo-400 font-mono tracking-widest bg-indigo-500/10 px-2 py-1 rounded-md border border-indigo-500/20 whitespace-nowrap">
                                            {selectedVehicle?.immatriculation || '--- --- ---'}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex gap-1 shrink-0">
                                    <div className="h-8 w-8 rounded-full bg-rose-500/80"></div>
                                    <div className="h-8 w-8 rounded-full bg-amber-500/80 -ml-4"></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-zinc-900 rounded-[32px] border border-border/50 p-6 space-y-6">
                        <div className="flex items-center gap-3">
                            <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-500">
                                <Info className="h-5 w-5" />
                            </div>
                            <h3 className="font-black tracking-tight">Conseils de Gestion</h3>
                        </div>

                        <div className="space-y-4">
                            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-950/50 border border-border/50 space-y-2">
                                <div className="text-[10px] font-black text-amber-600 uppercase tracking-widest">Solde Minimum</div>
                                <p className="text-xs leading-relaxed opacity-70">
                                    Maintenez au moins <span className="font-black text-foreground">200,000 Ar</span> par carte pour sécuriser les missions imprévues.
                                </p>
                            </div>

                            <div className="p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/10 space-y-2">
                                <div className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Suivi Budgétaire</div>
                                <p className="text-xs leading-relaxed opacity-70">
                                    Toutes les recharges sont archivées et consultables dans l'historique pour l'audit financier.
                                </p>
                            </div>

                            <div className="p-4 rounded-2xl bg-indigo-500/5 border border-indigo-500/10 space-y-2 text-center pt-6">
                                <AlertCircle className="h-8 w-8 text-indigo-600 mx-auto mb-2 opacity-50" />
                                <p className="text-[10px] italic opacity-60">
                                    "Une gestion rigoureuse évite les temps d'arrêt inutiles en station."
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default FuelRechargePage;
