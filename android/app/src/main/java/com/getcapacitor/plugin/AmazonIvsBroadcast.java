package com.getcapacitor.plugin;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.PermissionState;

import android.Manifest;
import android.util.Log;
import android.content.pm.PackageManager;
import android.content.Context;

import com.amazonaws.ivs.broadcast.BroadcastSession;
import com.amazonaws.ivs.broadcast.BroadcastException;
import com.amazonaws.ivs.broadcast.Presets;
import com.amazonaws.ivs.broadcast.Device;

import java.util.ArrayList;
import java.util.Collections;

@CapacitorPlugin(name = "AmazonIvsBroadcast")
public class AmazonIvsBroadcast extends Plugin {

    private static final String TAG = "IVSBroadcast";
    private BroadcastSession broadcastSession;
    private PluginCall pendingCall;

    @PluginMethod
    public void startBroadcast(PluginCall call) {
        String streamKey = call.getString("streamKey");
        if (streamKey == null || streamKey.isEmpty()) {
            call.reject("Must provide a stream key");
            return;
        }

        // Store the call for permission handling
        pendingCall = call;

        // Check permissions
        if (getPermissionState(Manifest.permission.CAMERA) != PermissionState.GRANTED ||
                getPermissionState(Manifest.permission.RECORD_AUDIO) != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "cameraPermsResult");
        } else {
            // Permissions already granted
            Log.d(TAG, "Permissions already granted");
            doStartBroadcast(call, streamKey);
        }
    }

    // Handle permission results
    @Override
    protected void handleRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.handleRequestPermissionsResult(requestCode, permissions, grantResults);

        if (pendingCall == null) {
            Log.e(TAG, "No pending call for permissions result");
            return;
        }

        boolean allGranted = true;
        for (int result : grantResults) {
            if (result != PackageManager.PERMISSION_GRANTED) {
                allGranted = false;
                break;
            }
        }

        if (allGranted) {
            String streamKey = pendingCall.getString("streamKey");
            Log.d(TAG, "Permissions granted, starting broadcast with stream key: " + streamKey);
            doStartBroadcast(pendingCall, streamKey);
        } else {
            pendingCall.reject("User denied required permissions");
        }

        pendingCall = null;
    }

    private void doStartBroadcast(PluginCall call, String streamKey) {
        try {
            Log.d(TAG, "=== doStartBroadcast STARTED ===");
            Log.d(TAG, "Stream key: " + (streamKey != null ? streamKey.substring(0, Math.min(10, streamKey.length())) + "..." : "NULL"));

            Context context = getContext();
            Log.d(TAG, "Context: " + (context != null ? "OK" : "NULL"));

            // Correctly get the device descriptors.
            Log.d(TAG, "Getting camera descriptors...");
            Device.Descriptor[] cameraDescriptors = Presets.Devices.FRONT_CAMERA(context);
            Log.d(TAG, "Camera descriptors count: " + cameraDescriptors.length);

            Log.d(TAG, "Getting microphone descriptors...");
            Device.Descriptor[] micDescriptors = Presets.Devices.MICROPHONE(context);
            Log.d(TAG, "Mic descriptors count: " + micDescriptors.length);

            // Combine the two arrays into a single array for the session constructor.
            Device.Descriptor[] devices = new Device.Descriptor[cameraDescriptors.length + micDescriptors.length];
            System.arraycopy(cameraDescriptors, 0, devices, 0, cameraDescriptors.length);
            System.arraycopy(micDescriptors, 0, devices, cameraDescriptors.length, micDescriptors.length);
            Log.d(TAG, "Total devices: " + devices.length);

            Log.d(TAG, "Creating BroadcastSession...");
            broadcastSession = new BroadcastSession(
                    context,
                    new BroadcastSession.Listener() {
                        @Override
                        public void onStateChanged(BroadcastSession.State state) {
                            Log.d(TAG, "Broadcast state changed: " + state);
                        }

                        @Override
                        public void onError(BroadcastException error) {
                            Log.e(TAG, "BROADCAST ERROR: " + error.getMessage());
                            Log.e(TAG, "Error details: ", error);
                            call.reject("Broadcast error: " + error.getMessage());
                        }
                    },
                    Presets.Configuration.STANDARD_PORTRAIT,
                    devices
            );
            Log.d(TAG, "BroadcastSession created successfully");

            // 1. **Get the ingest URL for your stream**
            String ingestUrl = call.getString("ingestUrl");
            Log.d(TAG, "Ingest URL: " + (ingestUrl != null ? ingestUrl.substring(0, Math.min(20, ingestUrl.length())) + "..." : "NULL"));

            if (ingestUrl == null || ingestUrl.isEmpty()) {
                Log.e(TAG, "MISSING ingest URL!");
                call.reject("Must provide the ingest URL for the stream");
                return;
            }

            // 2. **Start the broadcast**
            Log.d(TAG, "Starting broadcast with ingest URL and stream key...");
            broadcastSession.start(ingestUrl, streamKey);
            Log.d(TAG, "Broadcast started successfully!");

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("message", "Broadcast started successfully. Camera and microphone are live.");
            call.resolve(ret);
            Log.d(TAG, "=== doStartBroadcast COMPLETED SUCCESSFULLY ===");

        } catch (Exception e) {
            Log.e(TAG, "EXCEPTION in doStartBroadcast: " + e.getMessage());
            Log.e(TAG, "Exception type: " + e.getClass().getSimpleName());
            e.printStackTrace(); // This gives full stack trace
            call.reject("Failed to start broadcast: " + e.getMessage());
        }
    }

    @PluginMethod
    public void stopBroadcast(PluginCall call) {
        try {
            if (broadcastSession != null) {
                broadcastSession.stop();
                broadcastSession = null;
            }
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("message", "Broadcast stopped successfully.");
            call.resolve(ret);
        } catch (Exception e) {
            Log.e(TAG, "Error stopping broadcast", e);
            call.reject("Error stopping broadcast: " + e.getMessage());
        }
    }
}
