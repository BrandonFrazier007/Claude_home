import tkinter as tk
from tkinter import ttk, messagebox
from datetime import datetime, date
import calendar
import json
import os
from threading import Thread
import time

class ClockApp(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("Clock & Calendar App")
        self.geometry("800x600")
        
        self.alarms_file = "alarms.json"
        self.alarms = self.load_alarms()
        self.selected_date = None
        
        # Create notebook for tabs
        self.notebook = ttk.Notebook(self)
        self.notebook.pack(fill="both", expand=True)
        
        # Clock tab
        self.clock_frame = ttk.Frame(self.notebook)
        self.notebook.add(self.clock_frame, text="Clock")
        
        self.clock_label = tk.Label(self.clock_frame, font=("Arial", 24))
        self.clock_label.pack(pady=50)
        
        # Calendar tab
        self.calendar_frame = ttk.Frame(self.notebook)
        self.notebook.add(self.calendar_frame, text="Calendar")
        
        self.create_calendar()
        
        # Alarms tab
        self.alarms_frame = ttk.Frame(self.notebook)
        self.notebook.add(self.alarms_frame, text="Alarms")
        
        self.create_alarms_list()
        
        self.update_clock()
        
        # Start alarm checker thread
        self.alarm_thread = Thread(target=self.check_alarms, daemon=True)
        self.alarm_thread.start()
    
    def create_calendar(self):
        # Calendar controls frame
        controls_frame = tk.Frame(self.calendar_frame)
        controls_frame.pack(pady=10)
        
        # Month/Year navigation
        self.current_date = datetime.now()
        self.month = self.current_date.month
        self.year = self.current_date.year
        
        tk.Button(controls_frame, text="<", command=self.prev_month).pack(side="left", padx=5)
        self.month_label = tk.Label(controls_frame, font=("Arial", 16))
        self.month_label.pack(side="left", padx=20)
        tk.Button(controls_frame, text=">", command=self.next_month).pack(side="left", padx=5)
        
        # Calendar grid frame
        self.calendar_grid = tk.Frame(self.calendar_frame)
        self.calendar_grid.pack(pady=20)
        
        self.update_calendar()
    
    def update_calendar(self):
        # Clear existing calendar
        for widget in self.calendar_grid.winfo_children():
            widget.destroy()
        
        # Update month label
        self.month_label.config(text=f"{calendar.month_name[self.month]} {self.year}")
        
        # Day headers
        days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        for i, day in enumerate(days):
            tk.Label(self.calendar_grid, text=day, font=("Arial", 12, "bold")).grid(row=0, column=i, padx=10, pady=5)
        
        # Get calendar data
        cal = calendar.monthcalendar(self.year, self.month)
        
        # Create day buttons
        for week_num, week in enumerate(cal, start=1):
            for day_num, day in enumerate(week):
                if day == 0:
                    continue
                
                # Check if this day has alarms
                day_date = date(self.year, self.month, day)
                has_alarm = any(alarm['date'] == day_date.isoformat() for alarm in self.alarms)
                
                btn = tk.Button(self.calendar_grid, text=str(day), width=5, height=2,
                               bg="lightcoral" if has_alarm else "white",
                               command=lambda d=day: self.select_date(d))
                btn.grid(row=week_num, column=day_num, padx=5, pady=5)
                
                # Highlight today
                if (self.year == self.current_date.year and 
                    self.month == self.current_date.month and 
                    day == self.current_date.day):
                    btn.config(relief="solid", borderwidth=2)
    
    def prev_month(self):
        if self.month == 1:
            self.month = 12
            self.year -= 1
        else:
            self.month -= 1
        self.update_calendar()
    
    def next_month(self):
        if self.month == 12:
            self.month = 1
            self.year += 1
        else:
            self.month += 1
        self.update_calendar()
    
    def select_date(self, day):
        self.selected_date = date(self.year, self.month, day)
        self.show_alarm_dialog()
    
    def show_alarm_dialog(self):
        dialog = tk.Toplevel(self)
        dialog.title("Set Alarm")
        dialog.geometry("300x200")
        
        tk.Label(dialog, text=f"Set alarm for {self.selected_date.strftime('%B %d, %Y')}", 
                font=("Arial", 12)).pack(pady=10)
        
        # Time selection frame
        time_frame = tk.Frame(dialog)
        time_frame.pack(pady=20)
        
        # Hour selection (12-hour format)
        tk.Label(time_frame, text="Hour:").grid(row=0, column=0, padx=5)
        hour_var = tk.StringVar(value="12")
        hour_spin = tk.Spinbox(time_frame, from_=1, to=12, width=5, textvariable=hour_var)
        hour_spin.grid(row=0, column=1, padx=5)
        
        # Minute selection
        tk.Label(time_frame, text="Minute:").grid(row=0, column=2, padx=5)
        minute_var = tk.StringVar(value="00")
        minute_spin = tk.Spinbox(time_frame, from_=0, to=59, width=5, format="%02.0f", textvariable=minute_var)
        minute_spin.grid(row=0, column=3, padx=5)
        
        # AM/PM selection
        ampm_var = tk.StringVar(value="AM")
        ampm_combo = ttk.Combobox(time_frame, values=["AM", "PM"], width=5, textvariable=ampm_var, state="readonly")
        ampm_combo.grid(row=0, column=4, padx=5)
        
        # Alarm message
        tk.Label(dialog, text="Message:").pack()
        message_entry = tk.Entry(dialog, width=30)
        message_entry.pack(pady=5)
        message_entry.insert(0, "Alarm!")
        
        # Buttons
        button_frame = tk.Frame(dialog)
        button_frame.pack(pady=10)
        
        def save_alarm():
            hour = int(hour_var.get())
            minute = int(minute_var.get())
            ampm = ampm_var.get()
            
            # Convert to 24-hour format
            if ampm == "PM" and hour != 12:
                hour += 12
            elif ampm == "AM" and hour == 12:
                hour = 0
            
            alarm_time = f"{hour:02d}:{minute:02d}:00"
            message = message_entry.get()
            
            self.add_alarm(self.selected_date.isoformat(), alarm_time, message)
            self.update_calendar()
            self.update_alarms_list()
            dialog.destroy()
        
        tk.Button(button_frame, text="Save", command=save_alarm).pack(side="left", padx=5)
        tk.Button(button_frame, text="Cancel", command=dialog.destroy).pack(side="left", padx=5)
    
    def create_alarms_list(self):
        # Alarms listbox with scrollbar
        list_frame = tk.Frame(self.alarms_frame)
        list_frame.pack(fill="both", expand=True, padx=20, pady=20)
        
        scrollbar = tk.Scrollbar(list_frame)
        scrollbar.pack(side="right", fill="y")
        
        self.alarms_listbox = tk.Listbox(list_frame, yscrollcommand=scrollbar.set, height=15)
        self.alarms_listbox.pack(side="left", fill="both", expand=True)
        scrollbar.config(command=self.alarms_listbox.yview)
        
        # Delete button
        tk.Button(self.alarms_frame, text="Delete Selected", command=self.delete_selected_alarm).pack(pady=10)
        
        self.update_alarms_list()
    
    def update_alarms_list(self):
        self.alarms_listbox.delete(0, tk.END)
        for alarm in sorted(self.alarms, key=lambda x: (x['date'], x['time'])):
            date_obj = datetime.fromisoformat(alarm['date'])
            display_text = f"{date_obj.strftime('%b %d, %Y')} at {alarm['time']} - {alarm['message']}"
            self.alarms_listbox.insert(tk.END, display_text)
    
    def delete_selected_alarm(self):
        selection = self.alarms_listbox.curselection()
        if selection:
            index = selection[0]
            del self.alarms[index]
            self.save_alarms()
            self.update_alarms_list()
            self.update_calendar()
    
    def add_alarm(self, date, time, message):
        self.alarms.append({
            'date': date,
            'time': time,
            'message': message
        })
        self.save_alarms()
    
    def load_alarms(self):
        if os.path.exists(self.alarms_file):
            try:
                with open(self.alarms_file, 'r') as f:
                    return json.load(f)
            except:
                return []
        return []
    
    def save_alarms(self):
        with open(self.alarms_file, 'w') as f:
            json.dump(self.alarms, f, indent=2)
    
    def check_alarms(self):
        while True:
            now = datetime.now()
            current_date = now.date().isoformat()
            current_time = now.strftime("%H:%M:%S")
            
            for alarm in self.alarms[:]:  # Copy list to avoid modification during iteration
                if alarm['date'] == current_date and alarm['time'] == current_time:
                    self.show_alarm_notification(alarm)
                    self.alarms.remove(alarm)
                    self.save_alarms()
                    self.after(0, self.update_alarms_list)
                    self.after(0, self.update_calendar)
            
            time.sleep(1)
    
    def show_alarm_notification(self, alarm):
        def show_message():
            messagebox.showwarning("Alarm!", alarm['message'])
        
        self.after(0, show_message)
    
    def update_clock(self):
        now = datetime.now()
        current_time = now.strftime("%m/%d/%Y | %#I:%M:%S %p")
        self.clock_label.config(text=current_time)
        self.after(1000, self.update_clock)

if __name__ == "__main__":
    app = ClockApp()
    app.mainloop()