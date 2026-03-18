import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fuelService } from '@/services/fuelService';
import { Droplets, ArrowLeft, Loader2, Download, AlertTriangle, Fuel, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import * as XLSX from 'xlsx';

const FuelRecap: React.FC = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const { data: recapData, isLoading } = useQuery({
        queryKey: ['fuelRecapData'],
        queryFn: () => fuelService.getRecapData(),
        refetchInterval: 10000,
    });

    const formatDateFr = (dateStr: string | null) => {
        if (!dateStr) return '—';
        try {
            const date = new Date(dateStr);
            return date.toLocaleDateString('fr-FR');
        } catch (e) {
            return dateStr;
        }
    };

    const exportToExcel = () => {
        if (!recapData) return;

        // Define exact order and labels for Excel
        const dataToExport = recapData.map((row, idx) => ({
            "N°": idx + 1,
            "Date": formatDateFr(row.date),
            "Heure": row.heure || '',
            "N° ticket": row.numeroTicket || '',
            "Précédent Km": row.precedentKm || 0,
            "Actuel Km": row.actuelKm || 0,
            "Type de véhicule": row.typeVehicule || '',
            "Marque": row.marque || '',
            "Immatriculation": row.immatriculation || '',
            "Num carte carburant": row.numCarte || '',
            "Produit": row.produit || '',
            "Capacité réservoir (L)": row.capaciteReservoir || 0,
            "P.U": row.prixUnitaire || 0,
            "Solde Actuel": row.nouveauSolde || 0,
            "Qté restante": row.quantiteRestante || 0,
            "Distance possible QTE acheté (km)": row.distancePossible || 0,
            "Distance possible QTE restant (km)": row.distancePossibleRestant || 0,
            "Montant à approvisionner": row.totalAchete || 0
        }));

        const ws = XLSX.utils.json_to_sheet(dataToExport);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Recap Carburant");
        XLSX.writeFile(wb, `Recap_Carburant_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const alertVehicles = recapData?.filter(v => v.isLowFuel) || [];

    return (
        <div className="space-y-8 pb-12 bg-[#fafafa] dark:bg-zinc-950 min-h-screen">
            {/* --- Stylish Header --- */}
            <div className="bg-white dark:bg-zinc-900 border-b border-border/50 sticky top-0 z-30 backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80">
                <div className="max-w-[1600px] mx-auto px-6 h-20 flex items-center justify-between">
                    <div className="flex items-center gap-6">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => navigate('/fuel')}
                            className="rounded-full hover:bg-muted transition-colors"
                        >
                            <ArrowLeft className="h-5 w-5" />
                        </Button>
                        <div className="space-y-0.5">
                            <h1 className="text-xl font-black tracking-tight flex items-center gap-2">
                                <AlertTriangle className="h-5 w-5 text-amber-500" />
                                État de la Flotte
                            </h1>
                            <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-black">Supervision du Carburant & Stocks</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="hidden md:flex items-center gap-4 mr-4 text-[10px] uppercase font-black tracking-tighter text-muted-foreground">
                            <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-red-500" /> Alertes</div>
                            <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-500" /> OK</div>
                        </div>
                        <Button onClick={exportToExcel} variant="outline" className="h-10 px-6 rounded-xl border-border/50 bg-white dark:bg-zinc-900 font-bold gap-2 hover:bg-muted transition-all text-xs">
                            <Download className="h-4 w-4" />
                            Exporter Rapport
                        </Button>
                    </div>
                </div>
            </div>

            <div className="max-w-[1600px] mx-auto px-6 space-y-10">
                {isLoading ? (
                    <div className="flex flex-col justify-center items-center h-96 gap-4">
                        <div className="relative h-12 w-12">
                            <div className="absolute inset-0 rounded-full border-4 border-primary/20" />
                            <div className="absolute inset-0 rounded-full border-4 border-primary border-t-transparent animate-spin" />
                        </div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground animate-pulse">Chargement des données...</p>
                    </div>
                ) : (
                    <>
                        {/* --- Alerts Grid Section --- */}
                        <section className="space-y-6">
                            <div className="flex items-end justify-between">
                                <div className="space-y-1">
                                    <h2 className="text-2xl font-black tracking-tighter">Véhicules en Alerte</h2>
                                    <p className="text-sm text-muted-foreground font-medium">Priorité haute : Action requise immédiatement</p>
                                </div>
                                <Badge variant="destructive" className="h-8 px-4 rounded-full font-black text-xs shadow-lg shadow-red-200 dark:shadow-none">
                                    {alertVehicles.length} VÉHICULES
                                </Badge>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                {alertVehicles.length > 0 ? (
                                    alertVehicles.map((row, idx) => (
                                        <Card key={idx} className="group relative overflow-hidden border-none shadow-xl hover:shadow-2xl transition-all duration-300 rounded-3xl bg-white dark:bg-zinc-900 border border-red-100 dark:border-red-900/20">
                                            {/* Decorative Background Accent */}
                                            <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/5 rounded-bl-[100px] -z-0 group-hover:scale-110 transition-transform" />

                                            <CardContent className="p-6 space-y-6 relative z-10">
                                                <div className="flex items-start justify-between">
                                                    <div className="p-3 rounded-2xl bg-red-50 dark:bg-red-900/20 text-red-600">
                                                        <Droplets className="h-6 w-6" />
                                                    </div>
                                                    <div className="text-right">
                                                        <div className="text-[10px] font-black uppercase text-red-500 tracking-widest mb-1">Stock Critique</div>
                                                        <div className="text-2xl font-black text-red-600">{row.quantiteRestante?.toFixed(1)} <span className="text-sm font-bold opacity-70">L</span></div>
                                                    </div>
                                                </div>

                                                <div className="space-y-1">
                                                    <div className="text-xs text-muted-foreground font-bold uppercase tracking-tighter">{row.marque}</div>
                                                    <div className="text-xl font-black tracking-tight">{row.immatriculation}</div>
                                                </div>

                                                <div className="pt-4 border-t border-red-50 dark:border-red-900/10 grid grid-cols-2 gap-4">
                                                    <div>
                                                        <div className="text-[9px] uppercase font-black text-muted-foreground mb-1">Type</div>
                                                        <div className="text-xs font-bold capitalize">{row.typeVehicule}</div>
                                                    </div>
                                                    <div>
                                                        <div className="text-[9px] uppercase font-black text-muted-foreground mb-1">Distance est.</div>
                                                        <div className="text-xs font-black text-red-600">{Math.round(row.distancePossibleRestant || 0).toLocaleString()} km</div>
                                                    </div>
                                                </div>

                                                {user?.role !== 'direction' && (
                                                    <Button
                                                        onClick={() => navigate('/fuel')}
                                                        className="w-full h-12 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black text-xs shadow-lg shadow-red-200 dark:shadow-none mt-2 gap-2"
                                                    >
                                                        <Fuel className="h-4 w-4" />
                                                        NOUVEAU PLEIN
                                                    </Button>
                                                )}
                                            </CardContent>
                                        </Card>
                                    ))
                                ) : (
                                    <div className="col-span-full py-16 flex flex-col items-center justify-center bg-white dark:bg-zinc-900 rounded-3xl border border-dashed border-border/60">
                                        <div className="h-16 w-16 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-500 rounded-full flex items-center justify-center mb-4">
                                            <CheckCircle2 className="h-8 w-8" />
                                        </div>
                                        <p className="font-black text-lg">Aucune alerte en cours</p>
                                        <p className="text-xs text-muted-foreground mt-1">Tous les véhicules ont des stocks suffisants.</p>
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* --- Detailed Log Section --- */}
                        <section className="space-y-6">
                            <div className="space-y-1">
                                <h2 className="text-2xl font-black tracking-tighter">État de la Flotte (Détaillé)</h2>
                                <p className="text-sm text-muted-foreground font-medium">Récapitulatif complet par véhicule</p>
                            </div>

                            <Card className="rounded-[40px] overflow-hidden border-none shadow-2xl bg-white dark:bg-zinc-900">
                                <ScrollArea className="w-full">
                                    <div className="min-w-[2000px]">
                                        <table className="w-full">
                                            <thead>
                                                <tr className="bg-zinc-50 dark:bg-zinc-800/50">
                                                    {[
                                                        "N°", "Date", "Heure", "N° ticket", "Précédent Km", "Actuel Km", "Type de véhicule", "Marque",
                                                        "Immatriculation", "Num carte carburant", "Produit", "Capacité réservoir (L)", "P.U", "Solde Actuel",
                                                        "Qté restante", "Dist. possible QTE acheté (km)", "Dist. possible QTE restant (km)", "Montant à approvisionner"
                                                    ].map(h => (
                                                        <th key={h} className="text-left px-4 py-5 text-[9px] font-black uppercase text-muted-foreground tracking-widest whitespace-nowrap">
                                                            {h}
                                                        </th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border/40">
                                                {recapData?.map((row, idx) => (
                                                    <tr key={idx} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors group">
                                                        <td className="px-4 py-5 text-[10px] font-bold text-muted-foreground">{idx + 1}</td>
                                                        <td className="px-4 py-5 text-[10px] font-bold">{formatDateFr(row.date)}</td>
                                                        <td className="px-4 py-5 text-[10px] font-bold opacity-60">{row.heure || '—'}</td>
                                                        <td className="px-4 py-5 text-[10px] font-black font-mono text-primary">#{row.numeroTicket || '---'}</td>
                                                        <td className="px-4 py-5 text-[10px] font-bold">{row.precedentKm?.toLocaleString() || 0}</td>
                                                        <td className="px-4 py-5 text-[10px] font-bold">{row.actuelKm?.toLocaleString() || 0}</td>
                                                        <td className="px-4 py-5 text-[10px] font-black uppercase tracking-tighter opacity-70">{row.typeVehicule}</td>
                                                        <td className="px-4 py-5 text-[10px] font-bold">{row.marque}</td>
                                                        <td className="px-4 py-5 text-sm font-black tracking-tight">{row.immatriculation}</td>
                                                        <td className="px-4 py-5 text-[10px] font-black opacity-80">{row.numCarte || '—'}</td>
                                                        <td className="px-4 py-5">
                                                            <Badge variant="outline" className="rounded-lg border-border/60 text-[9px] py-0 h-5 font-bold whitespace-nowrap">
                                                                {row.produit || '—'}
                                                            </Badge>
                                                        </td>
                                                        <td className="px-4 py-5 text-[10px] font-black">{row.capaciteReservoir} L</td>
                                                        <td className="px-4 py-5 text-[10px] font-bold">{row.prixUnitaire?.toLocaleString()}</td>
                                                        <td className="px-4 py-5">
                                                            <div className={cn(
                                                                "text-[10px] font-black px-2 py-1 rounded-md inline-block",
                                                                (row.nouveauSolde || 0) < 0 ? "bg-red-500/10 text-red-600" : "bg-emerald-500/10 text-emerald-600"
                                                            )}>
                                                                {row.nouveauSolde?.toLocaleString()} Ar
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-5">
                                                            <div className={cn("text-xs font-black", row.isLowFuel ? "text-red-500" : "text-emerald-500")}>
                                                                {row.quantiteRestante?.toFixed(1)} L
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-5 text-[10px] font-bold text-center">
                                                            {Math.round(row.distancePossible || 0).toLocaleString()} <span className="opacity-50">km</span>
                                                        </td>
                                                        <td className="px-4 py-5 text-[10px] font-black text-center">
                                                            {Math.round(row.distancePossibleRestant || 0).toLocaleString()} <span className="opacity-50">km</span>
                                                        </td>
                                                        <td className="px-4 py-5 text-sm font-black text-indigo-600 dark:text-indigo-400">
                                                            {row.totalAchete?.toLocaleString()} <span className="text-[10px] font-bold">Ar</span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                    <ScrollBar orientation="horizontal" />
                                </ScrollArea>
                            </Card>
                        </section>
                    </>
                )}
            </div>
        </div>
    );
};

export default FuelRecap;
