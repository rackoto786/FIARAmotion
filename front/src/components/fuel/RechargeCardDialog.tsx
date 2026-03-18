import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Vehicle, FuelEntry } from '@/types';
import { CreditCard, Save, X, PlusCircle, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RechargeCardDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    vehicles: Vehicle[];
    fuelEntries: FuelEntry[];
    onSave: (data: any) => void;
}

export const RechargeCardDialog: React.FC<RechargeCardDialogProps> = ({
    open,
    onOpenChange,
    vehicles,
    fuelEntries,
    onSave
}) => {
    const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
    const [amount, setAmount] = useState<number>(0);
    const [notes, setNotes] = useState<string>('');
    const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);

    // Get unique cards based on vehicles that have a card number
    const vehiclesWithCards = vehicles.filter(v => !!v.num_nouvelle_carte_carburant);

    const selectedVehicle = vehicles.find(v => v.id === selectedVehicleId);

    // Get latest balance for selected card/vehicle (by insertion order, not date)
    const latestEntry = fuelEntries
        .filter(e => e.vehiculeId === selectedVehicleId)
        .sort((a, b) => new Date(b.createdAt || '').getTime() - new Date(a.createdAt || '').getTime())[0];

    const currentBalance = latestEntry?.nouveauSolde || 0;
    const estimatedNewBalance = currentBalance + amount;

    const handleAmountPreset = (value: number) => {
        setAmount(amount + value);
    };

    const handleSave = () => {
        if (!selectedVehicleId || amount <= 0) return;

        // This usually creates a technical fuel entry with only recharge data
        onSave({
            vehiculeId: selectedVehicleId,
            montantRecharge: amount,
            notes: notes,
            date: date,  // informational only, no effect on balance
            statut: 'en_attente',
            // Other fields would be populated by the main page logic or defaults
        });

        onOpenChange(false);
        // Reset form
        setAmount(0);
        setNotes('');
        setDate(new Date().toISOString().split('T')[0]);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-4xl p-0 overflow-hidden border-none bg-zinc-50 dark:bg-zinc-950 shadow-2xl">
                <div className="flex flex-col md:flex-row h-full">
                    {/* Left: Form */}
                    <div className="flex-1 p-8 space-y-6">
                        <DialogHeader>
                            <DialogTitle className="text-2xl font-bold flex items-center gap-2">
                                <PlusCircle className="h-6 w-6 text-indigo-600" />
                                Recharger une Carte Carburant
                            </DialogTitle>
                            <DialogDescription>
                                Ajoutez des fonds sur vos cartes de gestion pour permettre le plein de vos véhicules.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-6">
                            <div className="space-y-3">
                                <Label className="text-sm font-bold flex items-center gap-2">
                                    <CreditCard className="h-4 w-4 text-muted-foreground" />
                                    Sélectionner la carte
                                </Label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {vehiclesWithCards.map(v => (
                                        <button
                                            key={v.id}
                                            onClick={() => setSelectedVehicleId(v.id)}
                                            className={cn(
                                                "p-4 rounded-xl border-2 text-left transition-all relative overflow-hidden group",
                                                selectedVehicleId === v.id
                                                    ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20"
                                                    : "border-border bg-white dark:bg-zinc-900 hover:border-indigo-300"
                                            )}
                                        >
                                            <div className="flex justify-between items-start mb-2">
                                                <div className="font-bold text-sm">Carte {v.marque}</div>
                                                <div className={cn(
                                                    "p-1 rounded-full",
                                                    selectedVehicleId === v.id ? "bg-indigo-600 text-white" : "bg-muted text-muted-foreground"
                                                )}>
                                                    <CheckCircle2 className="h-3 w-3" />
                                                </div>
                                            </div>
                                            <div className="text-[10px] text-muted-foreground mb-1">
                                                Solde: <span className="font-bold text-indigo-600">
                                                    {(fuelEntries.filter(e => e.vehiculeId === v.id).sort((a, b) => new Date(b.createdAt || '').getTime() - new Date(a.createdAt || '').getTime())[0]?.nouveauSolde || 0).toLocaleString()} Ar
                                                </span>
                                            </div>
                                            <div className="text-[10px] font-mono tracking-wider opacity-60">
                                                {v.num_nouvelle_carte_carburant}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-3">
                                <Label className="text-sm font-bold">Montant à ajouter (Ar)</Label>
                                <div className="relative">
                                    <Input
                                        type="number"
                                        value={amount}
                                        onChange={(e) => setAmount(Number(e.target.value))}
                                        className="h-12 pl-4 text-lg font-bold bg-white dark:bg-zinc-900 rounded-xl border-border/50 focus:ring-indigo-500"
                                    />
                                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground font-bold">Ar</div>
                                </div>
                                <div className="grid grid-cols-4 gap-2">
                                    {[50000, 100000, 250000, 500000].map(val => (
                                        <Button
                                            key={val}
                                            type="button"
                                            variant="outline"
                                            onClick={() => handleAmountPreset(val)}
                                            className="h-9 rounded-lg text-xs font-bold border-indigo-100 dark:border-indigo-900/30 hover:bg-indigo-50 dark:hover:bg-indigo-900/20"
                                        >
                                            +{val.toLocaleString()}
                                        </Button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label className="text-sm font-bold">Date de la recharge (informatif)</Label>
                                <Input
                                    type="date"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                    className="h-12 bg-white dark:bg-zinc-900 rounded-xl border-border/50"
                                />
                                <p className="text-[10px] text-muted-foreground">La date est enregistrée pour référence uniquement. Elle n'affecte pas le solde.</p>
                            </div>

                            <div className="space-y-2">
                                <Label className="text-sm font-bold">Notes / Motif (Optionnel)</Label>
                                <Textarea
                                    placeholder="Ex: Recharge mensuelle budget park..."
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    className="bg-white dark:bg-zinc-900 rounded-xl border-border/50 min-h-[80px]"
                                />
                            </div>
                        </div>

                        <div className="pt-4">
                            <Button
                                onClick={handleSave}
                                disabled={!selectedVehicleId || amount <= 0}
                                className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-lg shadow-indigo-200 dark:shadow-none font-bold gap-2"
                            >
                                <PlusCircle className="h-5 w-5" />
                                Recharger la Carte
                            </Button>
                        </div>
                    </div>

                    {/* Right: Summary Visual */}
                    <div className="md:w-[350px] bg-indigo-600 p-8 text-white flex flex-col justify-between overflow-hidden relative">
                        {/* Decorative Background bubbles */}
                        <div className="absolute top-[-50px] right-[-50px] w-64 h-64 bg-white/10 rounded-full blur-3xl translate-x-10 -translate-y-10"></div>
                        <div className="absolute bottom-[-100px] left-[-100px] w-80 h-80 bg-indigo-400/20 rounded-full blur-3xl"></div>

                        <div className="relative z-10 space-y-8">
                            <div className="space-y-4">
                                <h4 className="text-[10px] font-black uppercase tracking-[0.2em] opacity-80">Visualisation Solde</h4>
                                <div className="space-y-1">
                                    <div className="text-5xl font-black">{estimatedNewBalance.toLocaleString()} Ar</div>
                                    <div className="text-[10px] font-medium opacity-60">Nouveau solde estimé</div>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="flex items-center gap-3 py-3 border-b border-indigo-400/30">
                                    <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></div>
                                    <div className="text-xs">Date d'effet: <span className="font-bold">Immédiate</span></div>
                                </div>
                                <div className="flex items-center gap-3 py-3 border-b border-indigo-400/30">
                                    <CheckCircle2 className="h-4 w-4 text-indigo-200" />
                                    <div className="text-xs">Sécurisé par le système de gestion de parc</div>
                                </div>
                            </div>

                            {/* Card Graphic */}
                            <div className="mt-8 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 p-6 shadow-2xl border border-white/20 h-44 flex flex-col justify-between">
                                <div className="flex justify-between items-start">
                                    <div className="font-black italic text-lg tracking-tighter">FLEET CARD</div>
                                    <div className="h-8 w-12 bg-amber-400/80 rounded-md backdrop-blur-sm shadow-inner relative overflow-hidden">
                                        <div className="absolute inset-0 grid grid-cols-4 grid-rows-4 opacity-20">
                                            {[...Array(16)].map((_, i) => <div key={i} className="border-[0.5px] border-black"></div>)}
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <div className="text-sm font-mono tracking-widest">{selectedVehicle?.num_nouvelle_carte_carburant || '•••• •••• •••• ••••'}</div>
                                    <div className="text-[8px] opacity-70 uppercase font-black">{selectedVehicle?.card_holder_name || 'GESTIONNAIRE PARC'}</div>
                                </div>
                            </div>
                        </div>

                        <div className="relative z-10 mt-8 p-4 rounded-xl bg-indigo-700/50 backdrop-blur-md border border-indigo-400/20 space-y-2">
                            <div className="flex items-start gap-3">
                                <Info className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                                <div className="space-y-1">
                                    <div className="text-[10px] font-bold text-amber-400 uppercase">Conseil de gestion</div>
                                    <p className="text-[10px] leading-relaxed opacity-80">
                                        Il est recommandé de maintenir un solde minimum de 200,000 Ar par véhicule pour éviter tout blocage en station service lors des longs trajets.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};
