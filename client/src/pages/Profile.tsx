import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { NotificationSettings } from "@/components/NotificationSettings";
import { LocationHistory } from "@/components/LocationHistory";
import { DataExport } from "@/components/DataExport";
import { User, Plus, X, Save, Sun, Pill, Edit2, Trash2, History, MapPin, Loader2, Navigation, HelpCircle, Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES, applyLanguageDirection } from "@/lib/i18n";
import { LocalStorageManager } from "@/lib/localStorage";
import { migrateMedicationsToProfile } from "@/lib/medicationMigration";
import { HistoricalWeatherService } from "@/lib/historicalWeatherService";
import { SymptomPredictor } from "@/lib/symptomPredictor";
import { MEDICATION_REFERENCE, DEFAULT_SYMPTOMS, MedicalCondition } from "@shared/schema";
import type { UserProfile, UserCondition, UserMedication } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useLocation as useLocationContext } from "@/contexts/LocationContext";
import { Link } from "wouter";
import { nanoid } from "nanoid";

export function Profile() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const locationContext = useLocationContext();
  const gpsLocation = locationContext.currentLocation;
  const [manualLocationInput, setManualLocationInput] = useState("");
  const [isUpdatingLocation, setIsUpdatingLocation] = useState(false);
  const [ageRange, setAgeRange] = useState("");
  const [gender, setGender] = useState("");
  const [skinTone, setSkinTone] = useState("");
  const [conditions, setConditions] = useState<UserCondition[]>([]);
  const [selectedCondition, setSelectedCondition] = useState<MedicalCondition | "">("");
  const [customConditionName, setCustomConditionName] = useState("");
  const [medications, setMedications] = useState<UserMedication[]>([]);
  const [showMedicationDialog, setShowMedicationDialog] = useState(false);
  const [editingMedication, setEditingMedication] = useState<UserMedication | null>(null);
  const [medForm, setMedForm] = useState({
    name: "",
    dosage: "",
    frequency: "",
    photosensitivity: false,
    category: "",
    notes: "",
    conditionIds: [] as string[],
  });
  const [showMedSuggestions, setShowMedSuggestions] = useState(false);
  const [filteredMeds, setFilteredMeds] = useState(MEDICATION_REFERENCE);
  
  const [isGeneratingHistory, setIsGeneratingHistory] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generationStep, setGenerationStep] = useState("");
  const [historyMonths, setHistoryMonths] = useState<"3" | "6" | "12">("12");

  useEffect(() => {
    migrateMedicationsToProfile();

    const profile = LocalStorageManager.getUserProfile();
    if (profile) {
      const birthYear = profile.yearOfBirth;
      const age = new Date().getFullYear() - birthYear;
      if (age < 18) setAgeRange("under-18");
      else if (age < 30) setAgeRange("18-29");
      else if (age < 50) setAgeRange("30-49");
      else if (age < 65) setAgeRange("50-64");
      else setAgeRange("65+");
      
      setGender(profile.gender);
      setSkinTone(profile.skinTone);
    }

    const userConditions = LocalStorageManager.getUserConditions();
    setConditions(userConditions);

    const userMedications = LocalStorageManager.getUserMedications();
    setMedications(userMedications);
  }, []);

  const handleSaveProfile = () => {
    const ageToYear: Record<string, number> = {
      "under-18": new Date().getFullYear() - 16,
      "18-29": new Date().getFullYear() - 25,
      "30-49": new Date().getFullYear() - 40,
      "50-64": new Date().getFullYear() - 57,
      "65+": new Date().getFullYear() - 70,
    };

    const profile: UserProfile = {
      id: "user-1",
      yearOfBirth: ageToYear[ageRange] || new Date().getFullYear() - 30,
      gender: gender,
      email: "",
      location: "",
      skinTone: skinTone,
      preferredUnits: "metric",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    LocalStorageManager.setUserProfile(profile);
    LocalStorageManager.setUserConditions(conditions);
    
    toast({
      title: "Profile saved!",
      description: "Your profile information has been updated",
    });
  };

  const handleAddCondition = () => {
    if (!selectedCondition) return;

    const newCondition: UserCondition = {
      id: `condition-${Date.now()}`,
      userId: "user-1",
      condition: selectedCondition as MedicalCondition,
      symptoms: [],
      medications: [],
      addedAt: new Date().toISOString(),
    };

    setConditions([...conditions, newCondition]);
    setSelectedCondition("");
  };

  const handleAddCustomCondition = () => {
    if (!customConditionName.trim()) return;

    const newCondition: UserCondition = {
      id: `condition-${Date.now()}`,
      userId: "user-1",
      condition: customConditionName.trim() as MedicalCondition,
      symptoms: [],
      medications: [],
      addedAt: new Date().toISOString(),
    };

    setConditions([...conditions, newCondition]);
    setCustomConditionName("");
  };

  const handleRemoveCondition = (conditionId: string) => {
    setConditions(conditions.filter(c => c.id !== conditionId));
  };

  const handleOpenAddMedication = () => {
    setEditingMedication(null);
    setMedForm({
      name: "",
      dosage: "",
      frequency: "",
      photosensitivity: false,
      category: "",
      notes: "",
      conditionIds: [],
    });
    setShowMedicationDialog(true);
  };

  const handleOpenEditMedication = (medication: UserMedication) => {
    setEditingMedication(medication);
    setMedForm({
      name: medication.name,
      dosage: medication.dosage || "",
      frequency: medication.frequency || "",
      photosensitivity: medication.photosensitivity,
      category: medication.category || "",
      notes: medication.notes || "",
      conditionIds: medication.conditionIds,
    });
    setShowMedicationDialog(true);
  };

  const handleSaveMedication = () => {
    if (!medForm.name.trim()) {
      toast({
        title: "Name required",
        description: "Please enter a medication name",
        variant: "destructive",
      });
      return;
    }

    if (editingMedication) {
      const updated: UserMedication = {
        ...editingMedication,
        ...medForm,
        name: medForm.name.trim(),
      };
      LocalStorageManager.updateUserMedication(editingMedication.id, updated);
      setMedications(medications.map(m => m.id === editingMedication.id ? updated : m));
      toast({ title: "Medication updated!" });
    } else {
      const refData = MEDICATION_REFERENCE.find(
        ref => ref.name.toLowerCase() === medForm.name.toLowerCase()
      );

      const newMed: UserMedication = {
        id: `med-${nanoid(10)}`,
        userId: "user-1",
        name: medForm.name.trim(),
        dosage: medForm.dosage,
        frequency: medForm.frequency,
        conditionIds: medForm.conditionIds,
        photosensitivity: refData?.photosensitivity || medForm.photosensitivity,
        category: refData?.category || medForm.category,
        notes: medForm.notes,
        createdAt: new Date().toISOString(),
      };

      LocalStorageManager.addUserMedication(newMed);
      setMedications([...medications, newMed]);
      toast({ title: "Medication added!" });
    }

    setShowMedicationDialog(false);
  };

  const handleDeleteMedication = (medicationId: string) => {
    if (confirm("Are you sure you want to delete this medication?")) {
      LocalStorageManager.deleteUserMedication(medicationId);
      setMedications(medications.filter(m => m.id !== medicationId));
      toast({ title: "Medication deleted" });
    }
  };

  const handleManualLocation = async () => {
    if (!manualLocationInput.trim()) return;
    
    setIsUpdatingLocation(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(manualLocationInput)}&limit=1`
      );
      const results = await response.json();
      
      if (results.length > 0) {
        const { lat, lon, display_name } = results[0];
        locationContext.updateProfileLocation({
          latitude: parseFloat(lat),
          longitude: parseFloat(lon),
          locationName: display_name.split(',')[0],
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        });
        toast({
          title: "Location updated!",
          description: `Set to ${display_name.split(',')[0]}`,
        });
        setManualLocationInput("");
      } else {
        toast({
          title: "Location not found",
          description: "Please try a different search term",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to search for location",
        variant: "destructive",
      });
    } finally {
      setIsUpdatingLocation(false);
    }
  };

  const handleUseGps = () => {
    locationContext.requestLocation();
    toast({
      title: "Requesting GPS...",
      description: "Please allow location access if prompted",
    });
  };

  const handleGenerateHistory = async () => {
    if (!gpsLocation) {
      toast({
        title: "Location required",
        description: "Please allow location access to generate historical data",
        variant: "destructive",
      });
      return;
    }

    if (conditions.length === 0) {
      toast({
        title: "Conditions required",
        description: "Please add at least one medical condition first",
        variant: "destructive",
      });
      return;
    }

    const userConditions = conditions.map(c => c.condition as MedicalCondition);
    const months = parseInt(historyMonths);

    setIsGeneratingHistory(true);
    setGenerationProgress(0);
    setGenerationStep("Fetching historical weather data...");

    try {
      const { startDate, endDate } = HistoricalWeatherService.getDateRange(months);
      
      const weatherData = await HistoricalWeatherService.fetchHistoricalWeather(
        gpsLocation.latitude,
        gpsLocation.longitude,
        startDate,
        endDate,
        (progress) => {
          setGenerationProgress(progress * 0.4);
        }
      );

      setGenerationStep(`Processing ${weatherData.length} days of weather data...`);
      setGenerationProgress(45);

      await new Promise(resolve => setTimeout(resolve, 500));

      setGenerationStep("Generating symptom predictions based on your conditions...");
      
      const entries = SymptomPredictor.generateHistoricalEntries(
        weatherData,
        userConditions,
        (progress) => {
          setGenerationProgress(45 + progress * 0.45);
        }
      );

      setGenerationStep("Saving entries to your history...");
      setGenerationProgress(92);

      entries.forEach(entry => {
        LocalStorageManager.saveSimpleSymptomEntry(entry);
      });

      setGenerationProgress(100);
      setGenerationStep("Complete!");

      await new Promise(resolve => setTimeout(resolve, 800));

      toast({
        title: "History generated!",
        description: `Created ${entries.length} days of predicted symptom history based on weather data and your conditions.`,
      });

    } catch (error) {
      console.error("Error generating history:", error);
      toast({
        title: "Generation failed",
        description: "Could not fetch historical weather data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingHistory(false);
      setGenerationProgress(0);
      setGenerationStep("");
    }
  };

  const conditionLabels: Record<MedicalCondition, string> = {
    asthma: "Asthma",
    migraine: "Migraine",
    "ehlers-danlos": "Ehlers-Danlos Syndrome",
    fibromyalgia: "Fibromyalgia",
    sad: "Seasonal Affective Disorder (SAD)",
    "pollen-allergy": "Pollen Allergy / Hay Fever",
    general: "General Health Tracking",
  };

  return (
    <div className="min-h-screen bg-[#1d6a8d] pb-20">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">
            Profile & Settings
          </h1>
          <p className="text-white/80 text-lg">Manage your health profile and medications</p>
        </div>

        {/* Personal Information */}
        <Card className="mb-6 bg-white/90" data-testid="profile-card">
          <CardHeader className="bg-[#183e5d] text-white">
            <CardTitle className="text-2xl">Personal Information</CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div>
              <Label htmlFor="age-range" className="text-base font-semibold">Age Range</Label>
              <Select value={ageRange} onValueChange={setAgeRange}>
                <SelectTrigger id="age-range" data-testid="select-age-range" className="mt-2">
                  <SelectValue placeholder="Select age range" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="under-18">Under 18</SelectItem>
                  <SelectItem value="18-29">18-29</SelectItem>
                  <SelectItem value="30-49">30-49</SelectItem>
                  <SelectItem value="50-64">50-64</SelectItem>
                  <SelectItem value="65+">65+</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="gender" className="text-base font-semibold">Gender</Label>
              <Select value={gender} onValueChange={setGender}>
                <SelectTrigger id="gender" data-testid="select-gender" className="mt-2">
                  <SelectValue placeholder="Select gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="non-binary">Non-binary</SelectItem>
                  <SelectItem value="prefer-not-to-say">Prefer not to say</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="skin-tone" className="text-base font-semibold">Skin Tone (for UV sensitivity)</Label>
              <Select value={skinTone} onValueChange={setSkinTone}>
                <SelectTrigger id="skin-tone" data-testid="select-skin-tone" className="mt-2">
                  <SelectValue placeholder="Select skin tone" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="type-1">Type I - Very fair, always burns</SelectItem>
                  <SelectItem value="type-2">Type II - Fair, usually burns</SelectItem>
                  <SelectItem value="type-3">Type III - Medium, sometimes burns</SelectItem>
                  <SelectItem value="type-4">Type IV - Olive, rarely burns</SelectItem>
                  <SelectItem value="type-5">Type V - Brown, very rarely burns</SelectItem>
                  <SelectItem value="type-6">Type VI - Dark brown/black, never burns</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Medications */}
        <Card className="mb-6 bg-white/90">
          <CardHeader className="bg-[#183e5d] text-white">
            <CardTitle className="text-2xl flex items-center gap-2">
              <Pill className="w-6 h-6" />
              My Medications
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            {medications.length === 0 ? (
              <p className="text-gray-500 text-center py-8">
                No medications added yet. Click "Add Medication" to get started.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {medications.map((med) => (
                  <div
                    key={med.id}
                    className="p-4 border rounded-lg bg-gray-50 space-y-2"
                    data-testid={`medication-${med.id}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="font-semibold text-lg flex items-center gap-2">
                          {med.name}
                          {med.photosensitivity && (
                            <span aria-label="Photosensitivity warning">
                              <Sun className="w-4 h-4 text-orange-500" aria-hidden="true" />
                            </span>
                          )}
                        </h3>
                        {med.category && (
                          <Badge variant="secondary" className="mt-1">
                            {med.category}
                          </Badge>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenEditMedication(med)}
                          data-testid={`button-edit-medication-${med.id}`}
                          aria-label={`Edit ${med.name}`}
                        >
                          <Edit2 className="w-4 h-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteMedication(med.id)}
                          data-testid={`button-delete-medication-${med.id}`}
                          aria-label={`Delete ${med.name}`}
                        >
                          <Trash2 className="w-4 h-4 text-red-500" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    {(med.dosage || med.frequency) && (
                      <div className="flex gap-2 flex-wrap">
                        {med.dosage && (
                          <Badge variant="outline">
                            {med.dosage}
                          </Badge>
                        )}
                        {med.frequency && (
                          <Badge variant="outline">
                            {med.frequency}
                          </Badge>
                        )}
                      </div>
                    )}

                    {med.conditionIds.length > 0 && (
                      <div className="flex gap-2 flex-wrap">
                        {med.conditionIds.map((conditionId) => {
                          const condition = conditions.find(c => c.id === conditionId);
                          return condition ? (
                            <Badge key={conditionId} className="bg-blue-100 text-blue-800">
                              {typeof condition.condition === 'string' && conditionLabels[condition.condition as MedicalCondition]
                                ? conditionLabels[condition.condition as MedicalCondition]
                                : condition.condition}
                            </Badge>
                          ) : null;
                        })}
                      </div>
                    )}

                    {med.notes && (
                      <p className="text-sm text-gray-600 mt-2">{med.notes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <Button
              onClick={handleOpenAddMedication}
              className="mt-4 w-full"
              data-testid="button-add-medication"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Medication
            </Button>
          </CardContent>
        </Card>

        {/* Medication Dialog */}
        <Dialog open={showMedicationDialog} onOpenChange={setShowMedicationDialog}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>
                {editingMedication ? "Edit Medication" : "Add Medication"}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div>
                <Label htmlFor="med-name">Medication Name *</Label>
                <div className="relative">
                  <Input
                    id="med-name"
                    value={medForm.name}
                    onChange={(e) => {
                      setMedForm({ ...medForm, name: e.target.value });
                      if (e.target.value.trim().length > 0) {
                        const filtered = MEDICATION_REFERENCE.filter(med =>
                          med.name.toLowerCase().includes(e.target.value.toLowerCase())
                        );
                        setFilteredMeds(filtered);
                        setShowMedSuggestions(filtered.length > 0);
                      } else {
                        setShowMedSuggestions(false);
                      }
                    }}
                    placeholder="e.g., Ibuprofen"
                    data-testid="input-medication-name"
                  />
                  {showMedSuggestions && filteredMeds.length > 0 && (
                    <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-y-auto">
                      {filteredMeds.slice(0, 10).map((med, idx) => (
                        <button
                          key={idx}
                          type="button"
                          className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center justify-between"
                          onClick={() => {
                            setMedForm({
                              ...medForm,
                              name: med.name,
                              category: med.category,
                              photosensitivity: med.photosensitivity,
                            });
                            setShowMedSuggestions(false);
                          }}
                        >
                          <div>
                            <div className="font-medium flex items-center gap-2">
                              {med.name}
                              {med.photosensitivity && (
                                <Sun className="w-3 h-3 text-orange-500" />
                              )}
                            </div>
                            <div className="text-sm text-gray-500">{med.category}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="med-dosage">Dosage</Label>
                  <Input
                    id="med-dosage"
                    value={medForm.dosage}
                    onChange={(e) => setMedForm({ ...medForm, dosage: e.target.value })}
                    placeholder="e.g., 200mg"
                    data-testid="input-medication-dosage"
                  />
                </div>
                <div>
                  <Label htmlFor="med-frequency">Frequency</Label>
                  <Input
                    id="med-frequency"
                    value={medForm.frequency}
                    onChange={(e) => setMedForm({ ...medForm, frequency: e.target.value })}
                    placeholder="e.g., Twice daily"
                    data-testid="input-medication-frequency"
                  />
                </div>
              </div>

              <div>
                <Label>Linked Conditions</Label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {conditions.map((condition) => (
                    <div key={condition.id} className="flex items-center">
                      <Checkbox
                        id={`cond-${condition.id}`}
                        checked={medForm.conditionIds.includes(condition.id)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setMedForm({
                              ...medForm,
                              conditionIds: [...medForm.conditionIds, condition.id],
                            });
                          } else {
                            setMedForm({
                              ...medForm,
                              conditionIds: medForm.conditionIds.filter(id => id !== condition.id),
                            });
                          }
                        }}
                        data-testid={`checkbox-condition-${condition.id}`}
                      />
                      <label htmlFor={`cond-${condition.id}`} className="ml-2 text-sm">
                        {typeof condition.condition === 'string' && conditionLabels[condition.condition as MedicalCondition]
                          ? conditionLabels[condition.condition as MedicalCondition]
                          : condition.condition}
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="photosensitivity"
                  checked={medForm.photosensitivity}
                  onCheckedChange={(checked) =>
                    setMedForm({ ...medForm, photosensitivity: !!checked })
                  }
                  data-testid="checkbox-photosensitivity"
                />
                <label htmlFor="photosensitivity" className="text-sm flex items-center gap-2">
                  <Sun className="w-4 h-4 text-orange-500" />
                  Photosensitivity warning (increases sun sensitivity)
                </label>
              </div>

              <div>
                <Label htmlFor="med-notes">Notes</Label>
                <Textarea
                  id="med-notes"
                  value={medForm.notes}
                  onChange={(e) => setMedForm({ ...medForm, notes: e.target.value })}
                  placeholder="Optional notes about this medication..."
                  rows={3}
                  data-testid="input-medication-notes"
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setShowMedicationDialog(false)}>
                Cancel
              </Button>
              <Button onClick={handleSaveMedication} data-testid="button-save-medication">
                {editingMedication ? "Update" : "Add"} Medication
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Medical Conditions */}
        <Card className="mb-6 bg-white/90">
          <CardHeader className="bg-[#183e5d] text-white">
            <CardTitle className="text-2xl">Medical Conditions</CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="space-y-3">
              {conditions.map((condition) => (
                <div key={condition.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="font-medium text-gray-900">
                    {conditionLabels[condition.condition] || condition.condition}
                  </span>
                  <Button
                    data-testid={`button-remove-condition-${condition.id}`}
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveCondition(condition.id)}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="space-y-3 pt-4 border-t">
              <div>
                <Label className="text-sm font-semibold mb-2 block">Quick Add Common Conditions</Label>
                <div className="flex gap-2">
                  <Select value={selectedCondition} onValueChange={(value) => setSelectedCondition(value as MedicalCondition)}>
                    <SelectTrigger data-testid="select-add-condition" className="flex-1">
                      <SelectValue placeholder="Select a condition" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="asthma">Asthma</SelectItem>
                      <SelectItem value="migraine">Migraine</SelectItem>
                      <SelectItem value="ehlers-danlos">Ehlers-Danlos Syndrome</SelectItem>
                      <SelectItem value="fibromyalgia">Fibromyalgia</SelectItem>
                      <SelectItem value="general">General Health Tracking</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    data-testid="button-add-condition"
                    onClick={handleAddCondition}
                    disabled={!selectedCondition}
                    className="bg-[#42b59e] hover:bg-[#369580]"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <div>
                <Label className="text-sm font-semibold mb-2 block">Or Add Custom Condition</Label>
                <div className="flex gap-2">
                  <Input
                    data-testid="input-custom-condition"
                    placeholder="Enter condition name (e.g., Arthritis, POTS, etc.)"
                    value={customConditionName}
                    onChange={(e) => setCustomConditionName(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === "Enter") {
                        handleAddCustomCondition();
                      }
                    }}
                  />
                  <Button
                    data-testid="button-add-custom-condition"
                    onClick={handleAddCustomCondition}
                    disabled={!customConditionName.trim()}
                    className="bg-[#42b59e] hover:bg-[#369580]"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Notification Settings */}
        <NotificationSettings />

        {/* Location Settings */}
        <Card className="mb-6 bg-white/90">
          <CardHeader className="bg-[#183e5d] text-white">
            <CardTitle className="text-2xl flex items-center gap-2">
              <MapPin className="w-6 h-6" />
              Location Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#05426a] font-bold">
              <MapPin className="w-5 h-5 text-[#42b59e]" />
              <span>
                Current: {gpsLocation?.locationName || 
                  (gpsLocation ? `${gpsLocation.latitude.toFixed(2)}°, ${gpsLocation.longitude.toFixed(2)}°` : 'Not set')}
              </span>
              {locationContext.isGpsResolved && (
                <Badge className="bg-[#42b59e] text-white">GPS</Badge>
              )}
            </div>

            <div className="space-y-3">
              <Label className="text-base font-bold text-[#05426a]">Search for a location</Label>
              <div className="flex gap-2">
                <Input
                  data-testid="input-manual-location"
                  placeholder="Enter city name (e.g., Hove, Brighton, London)"
                  value={manualLocationInput}
                  onChange={(e) => setManualLocationInput(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === "Enter") handleManualLocation();
                  }}
                />
                <Button
                  data-testid="button-set-location"
                  onClick={handleManualLocation}
                  disabled={!manualLocationInput.trim() || isUpdatingLocation}
                  className="bg-[#42b59e] hover:bg-[#369580]"
                >
                  {isUpdatingLocation ? <Loader2 className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4" />}
                </Button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">Or</span>
              <Button
                data-testid="button-use-gps"
                variant="outline"
                onClick={handleUseGps}
                className="text-[#1d6a8d] border-[#1d6a8d]"
              >
                <Navigation className="w-4 h-4 mr-2" />
                Use GPS Location
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Location History */}
        <LocationHistory />

        {/* Data Export */}
        <div className="mb-6">
          <DataExport />
        </div>

        {/* Generate History */}
        <Card className="mb-6 bg-white/90">
          <CardHeader className="bg-[#183e5d] text-white">
            <CardTitle className="text-2xl flex items-center gap-2">
              <History className="w-6 h-6" />
              Generate History
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <p className="text-[#05426a] font-bold text-base">
              Create predicted symptom history based on real weather data from your location. 
              Uses research from "Cloudy with a Chance of Pain" study to predict how weather 
              would have affected your conditions.
            </p>

            {gpsLocation ? (
              <div className="flex items-center gap-2 text-[#42b59e] font-bold">
                <MapPin className="w-5 h-5" />
                <span>Using location: {gpsLocation.latitude.toFixed(2)}°, {gpsLocation.longitude.toFixed(2)}°</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[#c24b4c] font-bold">
                <MapPin className="w-5 h-5" />
                <span>Location not available - please allow location access</span>
              </div>
            )}

            <div>
              <Label className="text-base font-bold text-[#05426a] mb-2 block">Time Period</Label>
              <div className="flex gap-3">
                {(["3", "6", "12"] as const).map((months) => (
                  <button
                    key={months}
                    onClick={() => setHistoryMonths(months)}
                    className={`px-4 py-2 rounded-lg font-bold transition-all ${
                      historyMonths === months
                        ? "bg-[#05426a] text-white"
                        : "bg-[#cce4f0] text-[#05426a] hover:bg-[#2d9abe] hover:text-white"
                    }`}
                    data-testid={`button-months-${months}`}
                  >
                    {months} Months
                  </button>
                ))}
              </div>
            </div>

            {conditions.length === 0 && (
              <div className="bg-[#ffd762] p-3 rounded-lg">
                <p className="text-[#05426a] font-bold">
                  Add at least one medical condition above to generate history.
                </p>
              </div>
            )}

            {isGeneratingHistory ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-[#05426a]">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="font-bold">{generationStep}</span>
                </div>
                <Progress value={generationProgress} className="h-3" />
                <p className="text-sm text-[#2d9abe] font-bold">{Math.round(generationProgress)}% complete</p>
              </div>
            ) : (
              <Button
                onClick={handleGenerateHistory}
                disabled={!gpsLocation || conditions.length === 0}
                className="w-full bg-[#1d6a8d] hover:bg-[#05426a] text-white font-bold py-6 text-lg"
                data-testid="button-generate-history"
              >
                <History className="w-5 h-5 mr-2" />
                Generate {historyMonths} Months of Predicted History
              </Button>
            )}

            <p className="text-sm text-[#2d9abe] font-bold italic">
              Note: This creates predicted data based on weather patterns and medical research. 
              It's a starting point for analysis - your actual symptoms may vary.
            </p>
          </CardContent>
        </Card>

        {/* Language Settings */}
        <Card className="mb-6 bg-white/90">
          <CardHeader className="bg-[#183e5d] text-white">
            <CardTitle className="text-2xl flex items-center gap-2">
              <Globe className="w-6 h-6" />
              {t("language.title")}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <Label className="text-base font-semibold mb-2 block">{t("language.selectLanguage")}</Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => {
                    i18n.changeLanguage(lang.code);
                    applyLanguageDirection(lang.code);
                    toast({ title: lang.label, description: `Language changed to ${lang.label}` });
                  }}
                  className={`flex items-center gap-2 px-4 py-3 rounded-lg font-semibold transition-all min-h-[44px] ${
                    i18n.language === lang.code || i18n.language.startsWith(lang.code + "-")
                      ? "bg-[#05426a] text-white ring-2 ring-[#41b59e]"
                      : "bg-[#cce4f0] text-[#05426a] hover:bg-[#2d9abe] hover:text-white"
                  }`}
                  aria-pressed={i18n.language === lang.code || i18n.language.startsWith(lang.code + "-")}
                  data-testid={`button-lang-${lang.code}`}
                >
                  <span className="text-lg" role="img" aria-label={lang.label}>{lang.flag}</span>
                  <span>{lang.label}</span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Help & Support Link */}
        <Link href="/help">
          <div className="mb-6 flex items-center justify-center gap-2 text-white/80 hover:text-white transition-colors cursor-pointer min-h-[44px] text-base font-semibold">
            <HelpCircle className="w-5 h-5" />
            {t("profile.helpLink")}
          </div>
        </Link>

        {/* Save Button */}
        <Button
          data-testid="button-save-profile"
          onClick={handleSaveProfile}
          className="w-full bg-[#42b59e] hover:bg-[#369580] text-white text-lg py-6"
        >
          <Save className="w-5 h-5 mr-2" />
          {t("profile.saveProfile")}
        </Button>
      </div>
    </div>
  );
}
