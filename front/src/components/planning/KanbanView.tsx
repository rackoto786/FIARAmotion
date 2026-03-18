import React, { useState, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Clock,
    Car,
    User,
    Calendar,
    ChevronRight,
    AlertCircle,
    CheckCircle2,
    XCircle,
    Archive,
    MapPin,
    ClipboardList,
    Trash2,
    CheckSquare,
    Square,
    X
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PLANNING_STATUS_LABELS } from '@/types';
import { typeConfig } from '@/pages/Planning';

interface KanbanViewProps {
    planningItems: any[];
    statusFilter: string;
    vehicles: any[];
    drivers: any[];
    onEditClick: (item: any) => void;
    onDeleteMany?: (ids: string[]) => void;
    onApproveMany?: (ids: string[]) => void;
    canDelete?: boolean;
}

const KanbanView: React.FC<KanbanViewProps> = ({
    planningItems,
    statusFilter,
    vehicles,
    drivers,
    onEditClick,
    onDeleteMany,
    onApproveMany,
    canDelete = false,
}) => {
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isSelectMode, setIsSelectMode] = useState(false);

    const toggleSelectMode = () => {
        setIsSelectMode(prev => !prev);
        setSelectedIds(new Set());
    };

    const toggleSelect = useCallback((id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    }, []);

    const selectAll = () => {
        const visibleItems = getVisibleItems();
        setSelectedIds(new Set(visibleItems.map((i: any) => i.id)));
    };

    const clearSelection = () => setSelectedIds(new Set());

    const handleDeleteSelected = () => {
        if (selectedIds.size === 0) return;
        onDeleteMany?.(Array.from(selectedIds));
        setSelectedIds(new Set());
        setIsSelectMode(false);
    };

    const handleApproveSelected = () => {
        if (selectedIds.size === 0) return;
        onApproveMany?.(Array.from(selectedIds));
        setSelectedIds(new Set());
        setIsSelectMode(false);
    };

    const getStatusConfig = (status: string) => {
        switch (status) {
            case 'en_attente':
                return { icon: Clock, color: 'text-amber-500', bg: 'bg-amber-500/10', border: 'border-amber-500/20' };
            case 'acceptee':
                return { icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' };
            case 'annulee':
                return { icon: XCircle, color: 'text-gray-500', bg: 'bg-gray-500/10', border: 'border-gray-500/20' };
            case 'rejetee':
                return { icon: AlertCircle, color: 'text-rose-500', bg: 'bg-rose-500/10', border: 'border-rose-500/20' };
            default:
                return { icon: Archive, color: 'text-blue-500', bg: 'bg-blue-500/10', border: 'border-blue-500/20' };
        }
    };

    const getVisibleItems = () => {
        if (statusFilter === 'all' || statusFilter === 'historique') {
            return planningItems;
        }
        return planningItems.filter(item => item.status === statusFilter);
    };

    const renderCard = (item: any) => {
        const vehicle = vehicles.find(v => v.id === item.vehiculeId);
        const driver = drivers.find(d => d.id === item.conducteurId);
        const config = typeConfig[item.type] || { label: item.type, icon: ClipboardList };
        const statusCfg = getStatusConfig(item.status);
        const StatusIcon = statusCfg.icon;
        const isSelected = selectedIds.has(item.id);

        const startDate = new Date(item.dateDebut);
        const endDate = new Date(item.dateFin);

        return (
            <Card
                key={item.id}
                onClick={(e) => {
                    if (isSelectMode) {
                        toggleSelect(item.id, e);
                    } else {
                        onEditClick(item);
                    }
                }}
                className={cn(
                    "group relative overflow-hidden border-white/5 bg-white/5 backdrop-blur-md transition-all hover:shadow-xl hover:shadow-black/20 cursor-pointer",
                    isSelected
                        ? "ring-2 ring-blue-500 bg-blue-500/10 hover:bg-blue-500/15"
                        : "hover:bg-white/10"
                )}
            >
                <div className={cn("absolute inset-y-0 left-0 w-1", statusCfg.bg.replace('/10', ''))} />

                {/* Checkbox visibile in select mode */}
                {isSelectMode && (
                    <div
                        className="absolute top-3 right-3 z-10"
                        onClick={(e) => toggleSelect(item.id, e)}
                    >
                        {isSelected
                            ? <CheckSquare className="w-5 h-5 text-blue-500" />
                            : <Square className="w-5 h-5 text-slate-400" />
                        }
                    </div>
                )}

                <CardContent className="p-4">
                    <div className="flex justify-between items-start mb-3">
                        <Badge variant="outline" className="bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-white gap-1.5 py-1">
                            <config.icon className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                            {config.label}
                        </Badge>
                        <div className={cn("flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded-full", statusCfg.bg, statusCfg.color)}>
                            <StatusIcon className="w-3.5 h-3.5" />
                            {PLANNING_STATUS_LABELS[item.status as keyof typeof PLANNING_STATUS_LABELS] || item.status}
                        </div>
                    </div>

                    <h4 className="text-slate-900 dark:text-white font-semibold mb-1 line-clamp-1 flex items-center gap-2">
                        {item.titre || item.description || "Sans titre"}
                        {item.nombreMissionnaires > 0 && (
                            <span className="text-[10px] font-bold text-orange-600 bg-orange-100 dark:bg-orange-500/20 px-1.5 py-0.5 rounded-md whitespace-nowrap">
                                {item.nombreMissionnaires} missionnaire(s)
                            </span>
                        )}
                    </h4>
                    {item.titre && item.description && (
                        <p className="text-xs text-gray-500 mb-3 line-clamp-2">
                            {item.description}
                        </p>
                    )}
                    {!item.titre && <div className="mb-3" />}

                    <div className="space-y-2 text-sm">
                        {item.trajet || item.lieuDestination ? (
                            <div className="flex items-center gap-2 text-gray-400">
                                <MapPin className="w-4 h-4 text-emerald-500/70" />
                                <span className="truncate">
                                    {item.trajet
                                        ? (item.trajet.startsWith(item.lieuDepart) ? item.trajet : `${item.lieuDepart || 'CAMPUS'} → ${item.trajet}`)
                                        : `${item.lieuDepart || 'CAMPUS'} → ${item.lieuDestination}`
                                    }
                                </span>
                            </div>
                        ) : null}

                        {item.missionnaire ? (
                            <div className="flex items-center gap-2 text-gray-400">
                                <User className="w-4 h-4 text-orange-500/70" />
                                <span className="truncate">
                                    {item.missionnaire}
                                </span>
                            </div>
                        ) : null}

                        <div className="flex items-center gap-2 text-gray-400">
                            <Car className="w-4 h-4 text-teal-500/70" />
                            <span className="truncate">
                                {vehicle ? `${vehicle.marque} ${vehicle.modele} (${vehicle.immatriculation || vehicle.matricule})` : "Véhicule non assigné"}
                            </span>
                        </div>

                        <div className="flex items-center gap-2 text-gray-400">
                            <User className="w-4 h-4 text-purple-500/70" />
                            <span className="truncate">
                                {driver ? `${driver.prenom} ${driver.nom}` : "Sans conducteur"}
                            </span>
                        </div>

                        <div className="flex items-center gap-2 text-gray-400 pt-1">
                            <Calendar className="w-4 h-4 text-blue-500/70" />
                            <span>
                                {startDate.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} • {startDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                                <ChevronRight className="inline w-3 h-3 mx-1 text-gray-600" />
                                {endDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                        </div>
                    </div>
                </CardContent>
            </Card>
        );
    };

    const visibleItems = getVisibleItems();

    return (
        <div className="relative">
            {/* Toolbar de sélection — uniquement pour admin/tech */}
            {canDelete && (
                <div className="flex items-center justify-between mb-4 px-1">
                    <div className="flex items-center gap-2">
                        <Button
                            variant={isSelectMode ? "default" : "outline"}
                            size="sm"
                            className={cn(
                                "gap-2 h-8 text-xs",
                                isSelectMode ? "bg-blue-600 hover:bg-blue-700 text-white" : ""
                            )}
                            onClick={toggleSelectMode}
                        >
                            <CheckSquare className="w-3.5 h-3.5" />
                            {isSelectMode ? "Annuler la sélection" : "Sélectionner"}
                        </Button>

                        {isSelectMode && (
                            <>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 text-xs gap-1"
                                    onClick={selectAll}
                                >
                                    Tout sélectionner ({visibleItems.length})
                                </Button>
                                {selectedIds.size > 0 && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-8 text-xs gap-1 text-slate-500"
                                        onClick={clearSelection}
                                    >
                                        <X className="w-3 h-3" /> Effacer
                                    </Button>
                                )}
                            </>
                        )}
                    </div>

                    {/* Barre d'action flottante quand des éléments sont sélectionnés */}
                    {isSelectMode && selectedIds.size > 0 && (
                        <div className="flex items-center gap-3 bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-200 dark:border-emerald-800/50 rounded-lg px-4 py-2 shadow-lg animate-in fade-in slide-in-from-right-4 duration-200">
                            <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                                {selectedIds.size} sélectionné{selectedIds.size > 1 ? 's' : ''}
                            </span>
                            <div className="flex gap-2">
                                <Button
                                    variant="default"
                                    size="sm"
                                    className="h-7 text-xs gap-1.5 shadow-md bg-emerald-600 hover:bg-emerald-700 text-white"
                                    onClick={handleApproveSelected}
                                >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Accepter la sélection
                                </Button>
                                <Button
                                    variant="destructive"
                                    size="sm"
                                    className="h-7 text-xs gap-1.5 shadow-md"
                                    onClick={handleDeleteSelected}
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Supprimer la sélection
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 p-2">
                {visibleItems.map(item => renderCard(item))}

                {planningItems.length === 0 && (
                    <div className="col-span-full py-20 flex flex-col items-center justify-center text-gray-500 bg-white/5 rounded-2xl border border-dashed border-white/10">
                        <Archive className="w-12 h-12 mb-4 opacity-20" />
                        <p className="text-lg">Aucune réservation trouvée</p>
                        <p className="text-sm">Essayez de changer de statut ou de période</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default KanbanView;
