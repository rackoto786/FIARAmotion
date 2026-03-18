import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Clock,
    MapPin,
    Car,
    Search,
    AlertCircle,
    CheckCircle2
} from 'lucide-react';
import { cn } from "@/lib/utils";
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api';
import { useToast } from '@/components/ui/use-toast';

interface AssignMissionDialogProps {
    isOpen: boolean;
    onClose: () => void;
    driverId: string;
    driverName: string;
    pendingMissions: any[];
    vehicles: any[];
}

export const AssignMissionDialog: React.FC<AssignMissionDialogProps> = ({
    isOpen,
    onClose,
    driverId,
    driverName,
    pendingMissions,
    vehicles,
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [assigningId, setAssigningId] = useState<string | null>(null);
    const queryClient = useQueryClient();
    const { toast } = useToast();

    const assignMutation = useMutation({
        mutationFn: async (missionId: string) => {
            const res = await apiClient.patch<any>(`/planning/${missionId}`, {
                conducteurId: driverId,
                status: 'planifie',
            });
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['planning'] });
            toast({
                title: "Conducteur assigné",
                description: `${driverName} a été assigné à la mission avec succès.`,
            });
            onClose();
        },
        onError: () => {
            toast({
                title: "Erreur",
                description: "Impossible d'assigner le conducteur. Veuillez réessayer.",
                variant: "destructive",
            });
        },
        onSettled: () => {
            setAssigningId(null);
        }
    });

    const filtered = pendingMissions.filter((m) => {
        const query = searchTerm.toLowerCase();
        return (
            (m.titre || m.description || '').toLowerCase().includes(query) ||
            (m.lieuDestination || '').toLowerCase().includes(query) ||
            (m.missionnaire || '').toLowerCase().includes(query)
        );
    });

    const handleAssign = (mission: any) => {
        setAssigningId(mission.id);
        assignMutation.mutate(mission.id);
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col bg-slate-50 dark:bg-zinc-950 border-slate-200 dark:border-zinc-800">
                <DialogHeader>
                    <DialogTitle className="text-xl font-bold flex items-center gap-2">
                        <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                            <Car className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                        </div>
                        Assigner une mission
                    </DialogTitle>
                    <DialogDescription>
                        Sélectionnez une mission en attente à assigner à{' '}
                        <span className="font-bold text-slate-900 dark:text-white">{driverName}</span>.
                    </DialogDescription>
                </DialogHeader>

                {/* Search */}
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                        placeholder="Rechercher une mission..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-9 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800"
                    />
                </div>

                {/* Mission list */}
                <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                    {filtered.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                            <AlertCircle className="h-10 w-10 mb-3 opacity-30" />
                            <p className="font-medium">Aucune mission en attente</p>
                            <p className="text-xs mt-1 opacity-70">
                                {searchTerm ? "Essayez une autre recherche." : "Toutes les missions ont déjà un conducteur assigné."}
                            </p>
                        </div>
                    ) : (
                        filtered.map((mission) => {
                            const vehicle = vehicles.find((v: any) => v.id === mission.vehiculeId);
                            const isAssigning = assigningId === mission.id;

                            return (
                                <div
                                    key={mission.id}
                                    className={cn(
                                        "group flex items-start gap-4 p-4 rounded-xl border bg-white dark:bg-zinc-900 cursor-pointer transition-all duration-200",
                                        "border-slate-200 dark:border-zinc-800 hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-md hover:shadow-blue-500/10"
                                    )}
                                    onClick={() => !isAssigning && handleAssign(mission)}
                                >
                                    {/* Icon */}
                                    <div className="mt-0.5 p-2 bg-amber-100 dark:bg-amber-900/20 rounded-lg flex-shrink-0">
                                        <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                                    </div>

                                    {/* Info */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-start justify-between gap-2">
                                            <h4 className="font-bold text-slate-900 dark:text-white truncate">
                                                {mission.titre || mission.description || "Sans titre"}
                                            </h4>
                                            <Badge className="flex-shrink-0 bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-none text-[10px] font-bold">
                                                En attente
                                            </Badge>
                                        </div>

                                        <div className="mt-2 space-y-1">
                                            <div className="flex items-center gap-1.5 text-xs text-slate-500">
                                                <Clock className="h-3 w-3 flex-shrink-0" />
                                                <span>
                                                    {format(parseISO(mission.dateDebut), 'dd MMM yyyy • HH:mm', { locale: fr })}
                                                    {' → '}
                                                    {format(parseISO(mission.dateFin), 'HH:mm', { locale: fr })}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
                                                <MapPin className="h-3 w-3 flex-shrink-0" />
                                                <span className="truncate">
                                                    {mission.lieuDepart || 'CAMPUS'} → {mission.lieuDestination || 'N/A'}
                                                </span>
                                            </div>
                                            {vehicle && (
                                                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                                                    <Car className="h-3 w-3 flex-shrink-0" />
                                                    <span className="truncate">{vehicle.marque} {vehicle.modele} ({vehicle.immatriculation})</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Assign CTA */}
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        className={cn(
                                            "flex-shrink-0 h-8 px-3 text-xs font-bold rounded-lg transition-all",
                                            "opacity-0 group-hover:opacity-100",
                                            "bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white dark:bg-blue-900/30 dark:text-blue-400 dark:hover:bg-blue-600 dark:hover:text-white"
                                        )}
                                        disabled={isAssigning}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleAssign(mission);
                                        }}
                                    >
                                        {isAssigning ? (
                                            <span className="flex items-center gap-1.5">
                                                <span className="h-3 w-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                                Assignation...
                                            </span>
                                        ) : (
                                            <span className="flex items-center gap-1.5">
                                                <CheckCircle2 className="h-3 w-3" />
                                                Assigner
                                            </span>
                                        )}
                                    </Button>
                                </div>
                            );
                        })
                    )}
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-zinc-800">
                    <Button variant="outline" onClick={onClose} className="w-full">
                        Annuler
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
};
